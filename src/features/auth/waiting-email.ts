import { z } from 'zod';

const KEY = 'rackfit.waiting-email';

/** Whose code we are waiting for. Kept in this tab, so an email address never sits in the address bar. */
export const waitingEmail = {
  read: (): string => {
    try {
      return z.email().safeParse(sessionStorage.getItem(KEY)).data ?? '';
    } catch {
      return '';
    }
  },
  write: (email: string): void => {
    try {
      sessionStorage.setItem(KEY, email);
    } catch {
      // The next page asks for it instead.
    }
  },
  clear: (): void => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing was kept.
    }
  },
};
