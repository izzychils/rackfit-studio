/** Who is signed in. Deliberately small: nothing in the app needs more yet. */
export interface Account {
  id: string;
  name: string;
  email: string;
  guest: boolean;
}

export interface Credentials {
  email: string;
  password: string;
}

export type AuthFailure = 'invalid-email' | 'password-too-short' | 'name-missing' | 'unavailable';
export type AuthResult = { ok: true; account: Account } | { ok: false; reason: AuthFailure };

/**
 * Everything the app asks of sign-in. Swap the demo for a real service by
 * writing one more of these and choosing it in client.ts. No page changes.
 */
export interface AuthClient {
  /** True when accounts are only pretend, so pages can say so. */
  readonly demo: boolean;
  current: () => Promise<Account | null>;
  signIn: (credentials: Credentials) => Promise<AuthResult>;
  signUp: (details: Credentials & { name: string }) => Promise<AuthResult>;
  continueAsGuest: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
}
