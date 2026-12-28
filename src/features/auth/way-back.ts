/** Only ever a page of this site, whatever the address says. */
export const safePath = (path: string | null): string | null => (path && /^\/(?!\/)[\w/?=&%.,-]*$/.test(path) ? path : null);

/** Where to go after signing in, as asked for in the address. */
export const nextPath = (fallback: string): string =>
  safePath(new URLSearchParams(window.location.search).get('next')) ?? fallback;

/** The way to a sign-in page that comes back here. For when something is pressed. A link asks WayIn. */
export const signInPath = (back = `${window.location.pathname}${window.location.search}`): string =>
  `/sign-in?next=${encodeURIComponent(back)}`;

export const withNext = (path: string, next: string | null): string => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

/** Another page of the sign-in, with the way back still on it. For when something is pressed. A link asks StillGoing. */
export const keepingNext = (path: string): string =>
  withNext(path, safePath(new URLSearchParams(window.location.search).get('next')));
