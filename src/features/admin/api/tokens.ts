import { z } from 'zod';

export const tokensSchema = z.object({ access_token: z.string(), refresh_token: z.string() });

/**
 * The short-lived access token lives in memory only. The refresh token is kept
 * so a reload does not sign the admin out: until the tab closes, or for the
 * week it lasts if they ask to stay signed in on this computer.
 */
const KEY = 'rackfit.admin';
let access: string | null = null;

const shelves = () => [sessionStorage, localStorage];

export function readRefreshToken(): string | null {
  try {
    for (const shelf of shelves()) {
      const found = z.string().min(1).safeParse(shelf.getItem(KEY));
      if (found.success) return found.data;
    }
  } catch {
    // Storage is blocked. The session then lasts until the page is reloaded.
  }
  return null;
}

export const accessToken = (): string | null => access;

/** Leave `stay` out to keep the token wherever the last one was. */
export function keepTokens(tokens: { access_token: string; refresh_token: string }, stay?: boolean): void {
  access = tokens.access_token;
  try {
    const lasting = stay ?? localStorage.getItem(KEY) !== null;
    for (const shelf of shelves()) shelf.removeItem(KEY);
    (lasting ? localStorage : sessionStorage).setItem(KEY, tokens.refresh_token);
  } catch {
    // As above.
  }
}

export function dropTokens(): void {
  access = null;
  try {
    for (const shelf of shelves()) shelf.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
