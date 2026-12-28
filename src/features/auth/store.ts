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
  /**
   * Why somebody who was signed in is not any more, without having asked to be:
   * their session ran out, or the shop did not answer.
   */
  trouble: 'lapsed' | 'no-answer' | null;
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
  const forget = (trouble: AuthState['trouble']) => {
    visit.clear();
    set({ account: null, trouble });
  };
  onSessionEnd(() => forget('lapsed'));
  return {
    account: undefined,
    trouble: null,
    load: () => {
      if (get().account !== undefined && get().trouble !== 'no-answer') return Promise.resolve();
      if (!visit.read()) {
        set({ account: null });
        return Promise.resolve();
      }
      // Several parts of a page ask at once. One question is enough.
      return (asking ??= authApi
        .current()
        .then((account) => set({ account, trouble: null }))
        .catch((error: unknown) => {
          // A shop that does not answer has not signed anybody out. The next page asks again.
          if (error instanceof ApiFailure && error.status === 401) forget('lapsed');
          else set({ account: null, trouble: 'no-answer' });
        })
        .finally(() => (asking = null)));
    },
    enter: (account) => {
      if (!get().account) visit.write(newKey());
      set({ account, trouble: null });
    },
    signOut: async () => {
      await authApi.signOut();
      forget(null);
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
