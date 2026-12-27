import type { ZodType } from 'zod';
import { API } from '@/domain/try-on/wire';
import { ApiFailure, callApi } from '@/lib/api';
import { tokensSchema } from './schemas';
import { accessToken, dropTokens, keepTokens, readRefreshToken } from './tokens';

const BASE = `${API}/admin`;

/** Called when the API no longer accepts who we are. The session store listens. */
let onSignedOut: () => void = () => {};
export const whenSignedOut = (listener: () => void): void => {
  onSignedOut = listener;
};

export const json = (method: 'POST' | 'PATCH', body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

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

let held = 0;
let owed = false;

/**
 * Asks the shop to show what was just changed, instead of within a minute. A
 * change counts as done once the shop knows, so the next page shows it.
 */
export async function refreshShop(): Promise<void> {
  if (held > 0) {
    owed = true;
    return;
  }
  const token = accessToken();
  if (!token) return;
  // The change itself is saved. If this fails, the shop catches up by itself.
  await fetch('/api/catalogue/refresh', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    // Closing the page must not stop it.
    keepalive: true,
  }).catch(() => null);
}

/** Runs many changes, and asks the shop to refresh once at the end. */
export async function inOneGo<T>(work: () => Promise<T>): Promise<T> {
  held += 1;
  try {
    return await work();
  } finally {
    held -= 1;
    if (owed && held === 0) {
      owed = false;
      await refreshShop();
    }
  }
}
