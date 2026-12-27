import { useEffect } from 'react';
import { create } from 'zustand';
import { useCartStore } from '@/features/cart/store';
import { auth } from './client';
import type { Account, AuthFailure, AuthResult } from './types';

interface AuthState {
  /** `undefined` until the server has said who this is, then an account or null. */
  account: Account | null | undefined;
  temporary: boolean;
  load: () => Promise<void>;
  enter: (attempt: Promise<AuthResult>) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  leave: (password: string) => Promise<AuthFailure | null>;
}

const NO_ANSWER = {
  ok: false,
  failures: [{ field: null, text: 'Sign-in is not answering. Try again, or continue as a guest.' }],
} as const;

let asking: Promise<void> | null = null;

export const useAuth = create<AuthState>()((set, get) => {
  const forget = () => {
    set({ account: null });
    useCartStore.getState().show(null);
    void useCartStore.getState().load();
  };
  return {
    account: undefined,
    temporary: false,
    load: () => {
      if (get().account !== undefined) return Promise.resolve();
      // Several parts of a page ask at once. One question is enough.
      return (asking ??= auth
        .current()
        .then((visit) => set(visit))
        // The shop works signed out, so not knowing is the same as nobody.
        .catch(() => set({ account: null }))
        .finally(() => (asking = null)));
    },
    enter: async (attempt) => {
      const result = await attempt.catch((): AuthResult => NO_ANSWER);
      if (result.ok) {
        set({ account: result.account });
        // The server has just joined the guest's cart to the account's.
        if (!result.account.guest) void useCartStore.getState().load();
      }
      return result;
    },
    signOut: async () => {
      await auth.signOut();
      forget();
    },
    leave: async (password) => {
      const failure = await auth.leave(password).catch(() => NO_ANSWER.failures[0]);
      if (!failure) forget();
      return failure;
    },
  };
});

/** The signed-in account, loading it the first time anyone asks. */
export function useAccount(): Account | null | undefined {
  const { account, load } = useAuth();
  useEffect(() => void load(), [load]);
  return account;
}
