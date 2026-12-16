import type { AuthFailure } from './types';

export const AUTH_MESSAGE: Record<AuthFailure, { field: 'name' | 'email' | 'password' | null; text: string }> = {
  'name-missing': { field: 'name', text: 'Enter a name, so we know what to call you.' },
  'invalid-email': { field: 'email', text: 'Enter an email address, like ada@example.com.' },
  'password-too-short': { field: 'password', text: 'Use at least 8 characters.' },
  unavailable: { field: null, text: 'Sign-in is not answering. Try again, or continue as a guest.' },
};
