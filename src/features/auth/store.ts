import { useEffect } from 'react';
import { create } from 'zustand';
import { auth } from './client';
import type { Account, AuthResult } from './types';

interface AuthState {
  /** `undefined` until storage has been read, then an account or null. */
  account: Account | null | undefined;
  load: () => Promise<void>;
  enter: (attempt: Promise<AuthResult>) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

export const useAuth = create<AuthState>()((set, get) => ({
  account: undefined,
  load: async () => {
    if (get().account === undefined) set({ account: await auth.current() });
  },
  enter: async (attempt) => {
    const result = await attempt.catch((): AuthResult => ({ ok: false, reason: 'unavailable' }));
    if (result.ok) set({ account: result.account });
    return result;
  },
  signOut: async () => {
    await auth.signOut();
    set({ account: null });
  },
}));

/** The signed-in account, loading it the first time anyone asks. */
export function useAccount(): Account | null | undefined {
  const { account, load } = useAuth();
  useEffect(() => void load(), [load]);
  return account;
}
