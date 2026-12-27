import { create } from 'zustand';
import type { StaffSession } from '@/domain/shop/contract';
import { can, type Permission, type Role } from '@/domain/shop/roles';
import { auth } from '@/features/auth/client';
import { useAuth } from '@/features/auth/store';
import type { Credentials } from '@/features/auth/types';
import { ApiFailure } from '@/lib/api';
import { sessionApi, whenTurnedAway } from './api';

interface StaffState {
  /** Null until the server has answered. */
  session: StaffSession | null;
  /** Why the server did not answer. */
  stuck: string | null;
  load: () => Promise<void>;
  signIn: (credentials: Credentials) => Promise<void>;
  /** Looks around as made-up staff. */
  tryRole: (role: Role) => Promise<void>;
  claim: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/** Who is at the dashboard. The shop's own accounts, with a role on top. */
export const useStaff = create<StaffState>()((set, get) => {
  whenTurnedAway(() => void get().load());
  return {
    session: null,
    stuck: null,
    load: async () => {
      try {
        set({ session: await sessionApi.read(), stuck: null });
      } catch (error) {
        set({ stuck: (error as Error).message });
      }
    },
    signIn: async (credentials) => {
      const result = await useAuth.getState().enter(auth.signIn(credentials));
      if (!result.ok) {
        const [first] = result.failures;
        const errors = result.failures.flatMap((f) => (f.field ? [{ field: f.field, message: f.text }] : []));
        throw new ApiFailure(422, first?.text ?? 'That did not work.', { errors });
      }
      await get().load();
    },
    tryRole: async (role) => {
      await sessionApi.demo(role);
      await get().load();
    },
    claim: async (code) => {
      await sessionApi.setup(code);
      await get().load();
    },
    signOut: async () => {
      await useAuth.getState().signOut();
      await get().load();
    },
  };
});

/** Hides what a role cannot do. The server refuses it as well. */
export function useMay(permission: Permission): boolean {
  const role = useStaff((s) => s.session?.role ?? null);
  return role !== null && can(role, permission);
}
