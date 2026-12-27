import { create } from 'zustand';
import { ApiFailure } from '@/lib/api';
import { session as api, type Admin } from './api';
import { refresh, whenSignedOut } from './api/client';
import { dropTokens, keepTokens } from './api/tokens';

interface SessionState {
  /** "checking" while a kept token is tried, and "stuck" when the API did not answer. */
  phase: 'checking' | 'out' | 'in' | 'stuck';
  admin: Admin | null;
  /** Said on the sign-in page, e.g. after a session ran out. */
  note: string | null;
  start: () => Promise<void>;
  signIn: (email: string, password: string, stay: boolean) => Promise<void>;
  signOut: () => void;
  setAdmin: (admin: Admin) => void;
}

export const useAdmin = create<SessionState>()((set, get) => {
  whenSignedOut(() => set({ phase: 'out', admin: null, note: 'Your session ended. Sign in again.' }));
  return {
    phase: 'checking',
    admin: null,
    note: null,
    start: async () => {
      if (get().phase === 'in') return;
      set({ phase: 'checking' });
      try {
        if (!(await refresh())) {
          dropTokens();
          return set({ phase: 'out' });
        }
        set({ phase: 'in', admin: await api.profile(), note: null });
      } catch (error) {
        // Being turned away is handled above. This is the API not answering.
        if (error instanceof ApiFailure && error.status === 401) return;
        set({ phase: 'stuck', note: (error as Error).message });
      }
    },
    signIn: async (email, password, stay) => {
      const { admin, ...tokens } = await api.signIn(email, password);
      keepTokens(tokens, stay);
      set({ phase: 'in', admin, note: null });
    },
    signOut: () => {
      dropTokens();
      set({ phase: 'out', admin: null, note: null });
    },
    setAdmin: (admin) => set({ admin }),
  };
});
