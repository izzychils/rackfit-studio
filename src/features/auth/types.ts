import type { Account as ShopAccount, ProfileInput } from '@/domain/shop/contract';

/** Who is here. A guest is only a note in this browser: the server never hears of one. */
export interface Account extends ShopAccount {
  guest: boolean;
}

export interface Credentials {
  email: string;
  password: string;
}

/** What went wrong, and which box it belongs to if it belongs to one. */
export interface AuthFailure {
  field: string | null;
  text: string;
}
export type AuthResult = { ok: true; account: Account } | { ok: false; failures: readonly AuthFailure[] };

export interface Visit {
  account: Account | null;
  /** True when the server forgets accounts now and then, so pages can say so. */
  temporary: boolean;
}

/** Everything the app asks of sign-in. */
export interface AuthClient {
  current: () => Promise<Visit>;
  signIn: (credentials: Credentials) => Promise<AuthResult>;
  signUp: (details: Credentials & { name: string }) => Promise<AuthResult>;
  continueAsGuest: () => Promise<AuthResult>;
  saveProfile: (profile: ProfileInput) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  /** Closes the account for good. Returns what went wrong, or null. */
  leave: (password: string) => Promise<AuthFailure | null>;
}
