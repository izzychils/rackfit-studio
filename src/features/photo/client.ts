import { z, type ZodType } from 'zod';
import {
  CONSENT_VERSION,
  failureCodeSchema,
  photoStatusSchema,
  type FailureCode,
  type PhotoStatus,
  type TryOnView,
} from '@/domain/try-on/contract';
import { FAILURES } from '@/domain/try-on/failures';
import { API, tryOnWireSchema } from '@/domain/try-on/wire';
import { ApiFailure, callApi } from '@/lib/api';

/** A failure the shopper can read, whichever side it came from. */
export class PhotoFailure extends Error {
  readonly code: FailureCode | 'OFFLINE';
  readonly retryable: boolean;
  /** How long the server asked us to wait before trying again. */
  readonly retryAfterSeconds: number | null;

  constructor(code: FailureCode | 'OFFLINE', message: string, retryable: boolean, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = 'PhotoFailure';
    this.code = code;
    this.retryable = retryable;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function explain(error: unknown): unknown {
  if (!(error instanceof ApiFailure)) return error;
  if (error.status === 0) return new PhotoFailure('OFFLINE', error.message, true);
  const known = failureCodeSchema.safeParse(error.code);
  if (known.success) return new PhotoFailure(known.data, error.message, error.retryable, error.retryAfterSeconds);
  // A proxy in front of the API can reject a large body before it gets there.
  const code = error.status === 413 ? 'IMAGE_TOO_LARGE' : 'INTERNAL';
  return new PhotoFailure(code, FAILURES[code].message, FAILURES[code].retryable);
}

async function request<T>(path: string, init: RequestInit, schema: ZodType<T>): Promise<T> {
  try {
    // A try-on carries a key of its own, so sending it twice still spends one credit.
    return await callApi(`${API}${path}`, init, schema, { repeatable: true });
  } catch (error) {
    throw explain(error);
  }
}

export interface PhotoApi {
  start(input: { variantId: string; key: string; photo: Blob; signal: AbortSignal }): Promise<TryOnView>;
  check(id: string, signal?: AbortSignal): Promise<TryOnView>;
  status(): Promise<PhotoStatus>;
  clear(): Promise<void>;
}

export const photoApi: PhotoApi = {
  start({ variantId, key, photo, signal }) {
    const body = new FormData();
    body.set('photo', photo, 'photo.jpg');
    body.set('variant_id', variantId);
    body.set('idempotency_key', key);
    body.set('adult', 'true');
    body.set('photo_rights', 'true');
    body.set('consent_version', CONSENT_VERSION);
    return request('/try-ons', { method: 'POST', body, signal }, tryOnWireSchema);
  },
  check: (id, signal) => request(`/try-ons/${encodeURIComponent(id)}`, signal ? { signal } : {}, tryOnWireSchema),
  status: () => request('/photo-status', {}, photoStatusSchema),
  async clear() {
    try {
      await request('/session-media', { method: 'DELETE' }, z.object({ cleared: z.number() }));
    } catch {
      throw new PhotoFailure('INTERNAL', 'Your session could not be cleared. Try again in a moment.', true);
    }
  },
};
