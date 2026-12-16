import type { z } from 'zod';
import {
  apiErrorSchema,
  CONSENT_VERSION,
  photoStatusSchema,
  tryOnViewSchema,
  type FailureCode,
  type PhotoStatus,
  type TryOnView,
} from '@/domain/try-on/contract';
import { FAILURES } from '@/domain/try-on/failures';

/** A failure the shopper can read, whichever side it came from. */
export class PhotoFailure extends Error {
  readonly code: FailureCode | 'OFFLINE';
  readonly retryable: boolean;

  constructor(code: FailureCode | 'OFFLINE', message: string, retryable: boolean) {
    super(message);
    this.name = 'PhotoFailure';
    this.code = code;
    this.retryable = retryable;
  }
}

async function request<T>(path: string, init: RequestInit, schema: z.ZodType<T>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, credentials: 'same-origin', cache: 'no-store' });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new PhotoFailure('OFFLINE', 'The connection dropped. Check it and try again.', true);
  }
  const body: unknown = await response.json().catch(() => undefined);
  if (response.ok) {
    const parsed = schema.safeParse(body);
    if (parsed.success) return parsed.data;
  }
  const failure = apiErrorSchema.safeParse(body);
  if (failure.success) throw new PhotoFailure(failure.data.error.code, failure.data.error.message, failure.data.error.retryable);
  // A proxy in front of the app can reject a large body before it reaches us.
  const code = response.status === 413 ? 'IMAGE_TOO_LARGE' : 'INTERNAL';
  throw new PhotoFailure(code, FAILURES[code].message, FAILURES[code].retryable);
}

export interface PhotoApi {
  start(input: { variantId: string; key: string; photo: Blob; signal: AbortSignal }): Promise<TryOnView>;
  check(id: string, signal: AbortSignal): Promise<TryOnView>;
  status(): Promise<PhotoStatus>;
  clear(): Promise<void>;
}

export const photoApi: PhotoApi = {
  start({ variantId, key, photo, signal }) {
    const body = new FormData();
    body.set('photo', photo, 'photo.jpg');
    body.set('variantId', variantId);
    body.set('idempotencyKey', key);
    body.set('adult', 'true');
    body.set('photoRights', 'true');
    body.set('consentVersion', CONSENT_VERSION);
    return request('/api/try-ons', { method: 'POST', body, signal }, tryOnViewSchema);
  },
  check: (id, signal) => request(`/api/try-ons/${encodeURIComponent(id)}`, { signal }, tryOnViewSchema),
  status: () => request('/api/photo-status', {}, photoStatusSchema),
  async clear() {
    const response = await fetch('/api/session-media', { method: 'DELETE', credentials: 'same-origin' }).catch(() => null);
    if (!response?.ok) throw new PhotoFailure('INTERNAL', 'Your session could not be cleared. Try again in a moment.', true);
  },
};
