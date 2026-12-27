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
import { tryOnWireSchema } from '@/domain/try-on/wire';
import { authApi } from '@/features/auth/client';
import { useAuth } from '@/features/auth/store';
import { ApiFailure } from '@/lib/api';
import { shop } from '@/lib/shop-api';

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

async function request<T>(path: string, schema: ZodType<T>, call: Parameters<typeof shop>[2] = {}): Promise<T> {
  try {
    return await shop(path, schema, call);
  } catch (error) {
    throw explain(error);
  }
}

/** A photo, or an earlier try-on of the same photo, which saves sending it again. */
export type PhotoSource = Blob | { previousId: string };

export interface PhotoApi {
  start(input: { variantId: string; key: string; photo: PhotoSource; signal: AbortSignal }): Promise<TryOnView>;
  check(id: string, signal?: AbortSignal): Promise<TryOnView>;
  status(): Promise<PhotoStatus>;
  clear(): Promise<void>;
}

const readStatus = () => request('/photo-status', photoStatusSchema);

export const photoApi: PhotoApi = {
  start({ variantId, key, photo, signal }) {
    const body = new FormData();
    if (photo instanceof Blob) body.set('photo', photo, 'photo.jpg');
    else body.set('previous_try_on_id', photo.previousId);
    body.set('variant_id', variantId);
    body.set('idempotency_key', key);
    body.set('adult', 'true');
    body.set('photo_rights', 'true');
    body.set('consent_version', CONSENT_VERSION);
    // It carries a key of its own, so sending it twice still spends one credit.
    return request('/try-ons', tryOnWireSchema, { method: 'POST', body, signal, repeatable: true });
  },
  check: (id, signal) => request(`/try-ons/${encodeURIComponent(id)}`, tryOnWireSchema, { signal }),
  async status() {
    const status = await readStatus();
    if (!status.signInFirst || !useAuth.getState().account) return status;
    // This address answers everybody, so it does not say that a session only needs renewing.
    await authApi.current().catch(() => undefined);
    return readStatus();
  },
  async clear() {
    try {
      await request('/session-media', z.object({ cleared: z.number() }), { method: 'DELETE' });
    } catch (error) {
      // Nobody is signed in, so there is nothing of theirs to clear.
      if (error instanceof PhotoFailure && error.code === 'SESSION_REQUIRED') return;
      throw new PhotoFailure('INTERNAL', 'Your results could not be cleared. Try again in a moment.', true);
    }
  },
};
