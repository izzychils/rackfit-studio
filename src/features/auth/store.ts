import { useEffect } from 'react';
import { z } from 'zod';
import { create } from 'zustand';
import type { Account } from '@/domain/shop/account';
import { ApiFailure, newKey } from '@/lib/api';
import { onSessionEnd } from '@/lib/shop-api';
import { storedValue } from '@/lib/storage';
import { authApi } from './client';

interface AuthState {
  /** `undefined` until the API has said who this is, then an account or null. */
  account: Account | null | undefined;
  load: () => Promise<void>;
  /** After signing in, or after changing a detail. */
  enter: (account: Account) => void;
  signOut: () => Promise<void>;
}

/**
 * A made-up name for the last sign-in on this browser. It opens nothing. Without
 * it, every visitor would have to wait for the API to say it does not know them.
 */
const visit = storedValue('rackfit.visit', z.string().nullable(), null);
export const visitId = (): string | null => visit.read();

let asking: Promise<void> | null = null;

export const useAuth = create<AuthState>()((set, get) => {
  const forget = () => {
    visit.clear();
    set({ account: null });
  };
  onSessionEnd(forget);
  return {
    account: undefined,
    load: () => {
      if (get().account !== undefined) return Promise.resolve();
      if (!visit.read()) {
        set({ account: null });
        return Promise.resolve();
      }
      // Several parts of a page ask at once. One question is enough.
      return (asking ??= authApi
        .current()
        .then((account) => set({ account }))
        .catch((error: unknown) => {
          // A shop that does not answer has not signed anybody out. The next page asks again.
          if (error instanceof ApiFailure && error.status === 401) forget();
          else set({ account: null });
        })
        .finally(() => (asking = null)));
    },
    enter: (account) => {
      if (!get().account) visit.write(newKey());
      set({ account });
    },
    signOut: async () => {
      await authApi.signOut();
      forget();
    },
  };
});

/** The signed-in account, loading it the first time anyone asks. */
export function useAccount(): Account | null | undefined {
  const { account, load } = useAuth();
  useEffect(() => void load(), [load]);
  return account;
}

/** Runs now if somebody is signed in, and again whenever that changes. */
export function whenAccountChanges(run: (id: string | null) => void): () => void {
  let before: string | null = null;
  const look = (account: Account | null | undefined) => {
    const id = account?.id ?? null;
    if (account === undefined || id === before) return;
    before = id;
    run(id);
  };
  look(useAuth.getState().account);
  return useAuth.subscribe((s) => look(s.account));
}
