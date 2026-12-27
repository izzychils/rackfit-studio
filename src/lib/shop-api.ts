import { z, type ZodType } from 'zod';
import { API } from '@/config/api';
import { ApiFailure, callApi } from './api';

/**
 * Calls the shop as whoever is signed in. The session is two cookies that no
 * script can read, so there is nothing to attach and nothing to keep. When the
 * short one runs out, the first call to notice renews it and carries on.
 */

interface Call {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal | undefined;
  /** For a POST that carries a key of its own, so sending it twice counts once. */
  repeatable?: boolean;
}

/** Signing in cannot be fixed by renewing a session. Changing a password can. */
const OPEN = /^\/auth\/(?!change-password)/;

let renewing: Promise<unknown> | null = null;
const listeners = new Set<() => void>();

/** Hears about it when a session is over for good. */
export function onSessionEnd(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** For replies that only say "done". */
export const nothing = z.unknown();

export async function shop<T>(
  path: string,
  schema: ZodType<T>,
  { method = 'GET', body, signal, repeatable }: Call = {},
): Promise<T> {
  const plain = body === undefined || body instanceof FormData;
  const init: RequestInit = {
    method,
    ...(signal && { signal }),
    ...(body !== undefined && { body: plain ? (body as FormData) : JSON.stringify(body) }),
    ...(!plain && { headers: { 'content-type': 'application/json' } }),
  };
  const send = () => callApi(`${API}${path}`, init, schema, repeatable === undefined ? {} : { repeatable });
  try {
    return await send();
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.status !== 401 || error.code === 'WRONG_CREDENTIALS' || OPEN.test(path))
      throw error;
    // Many calls can notice at once. They share one renewal.
    renewing ??= callApi(`${API}/auth/refresh`, { method: 'POST' }, nothing).finally(() => (renewing = null));
    await renewing.catch((reason: unknown) => {
      if (!(reason instanceof ApiFailure) || reason.status !== 401) throw reason;
      for (const tell of listeners) tell();
      throw error;
    });
    return send();
  }
}
