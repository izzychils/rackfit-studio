import { z, type ZodType } from 'zod';
import { API } from '@/config/api';
import { ApiFailure, callApi } from '@/lib/api';
import { accessToken, dropTokens, keepTokens, readRefreshToken, tokensSchema } from './tokens';

const BASE = `${API}/admin`;

/** Called when the API no longer accepts who we are. The session store listens. */
let onSignedOut: () => void = () => {};
export const whenSignedOut = (listener: () => void): void => {
  onSignedOut = listener;
};

export const json = (method: 'POST' | 'PUT' | 'PATCH', body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

/** For replies whose data the dashboard does not use. */
export const ignored = z.unknown();
/** One part of an address. */
export const id = encodeURIComponent;

export function query(values: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') search.set(key, String(value));
  return search.size > 0 ? `?${search}` : '';
}

/** For the two calls that come before there is a token. */
export const openCall = <T>(path: string, init: RequestInit, schema: ZodType<T>): Promise<T> =>
  // Neither changes anything on the API, so both can be sent again.
  callApi(`${BASE}${path}`, init, schema, { repeatable: true });

let refreshing: Promise<boolean> | null = null;

/**
 * Trades the refresh token for new ones. Several calls can find their token
 * expired at the same moment, so they all wait for the same trade.
 * Resolves to false when the admin has to sign in again.
 */
export function refresh(): Promise<boolean> {
  refreshing ??= trade().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function trade(): Promise<boolean> {
  const token = readRefreshToken();
  if (!token) return false;
  try {
    keepTokens(await openCall('/auth/refresh', json('POST', { refresh_token: token }), tokensSchema));
    return true;
  } catch (error) {
    // A dropped connection or a server fault says nothing about the token.
    if (error instanceof ApiFailure && (error.status === 0 || error.status >= 500)) throw error;
    return false;
  }
}

/** A call as the signed-in admin. An expired token is renewed once, unseen. */
export async function adminCall<T>(path: string, init: RequestInit, schema: ZodType<T>): Promise<T> {
  const send = () => {
    const headers = new Headers(init.headers);
    const token = accessToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
    return callApi(`${BASE}${path}`, { ...init, headers }, schema);
  };
  try {
    return await send();
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.status !== 401) throw error;
    if (await refresh()) return await send();
    dropTokens();
    onSignedOut();
    throw error;
  }
}
