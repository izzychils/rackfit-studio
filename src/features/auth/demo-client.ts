import { z } from 'zod';
import { storedValue, type StoredValue } from '@/lib/storage';
import type { Account, AuthClient, AuthResult } from './types';

const accountSchema = z.object({ id: z.string(), name: z.string(), email: z.string(), guest: z.boolean() });
const MIN_PASSWORD = 8;

const nameFrom = (email: string) => {
  const first = email.split('@')[0]?.split(/[._+-]/)[0] ?? '';
  return first ? first[0]!.toUpperCase() + first.slice(1) : 'Friend';
};

/**
 * Stands in for a real service while the app is being tested. It accepts any
 * email and password and protects nothing. The password is checked for length
 * and then dropped: it is never stored and never leaves the page.
 */
export function createDemoAuth(
  store: StoredValue<Account | null> = storedValue('rackfit.account', accountSchema.nullable(), null),
  makeId: () => string = () => Math.random().toString(36).slice(2, 10),
): AuthClient {
  const enter = (account: Account): AuthResult => {
    store.write(account);
    return { ok: true, account };
  };
  const check = (email: string, password: string): AuthResult | null => {
    if (!z.email().safeParse(email.trim()).success) return { ok: false, reason: 'invalid-email' };
    return password.length < MIN_PASSWORD ? { ok: false, reason: 'password-too-short' } : null;
  };
  return {
    demo: true,
    current: async () => store.read(),
    signIn: async ({ email, password }) =>
      check(email, password) ?? enter({ id: makeId(), name: nameFrom(email.trim()), email: email.trim(), guest: false }),
    signUp: async ({ name, email, password }) => {
      if (!name.trim()) return { ok: false, reason: 'name-missing' };
      return check(email, password) ?? enter({ id: makeId(), name: name.trim(), email: email.trim(), guest: false });
    },
    continueAsGuest: async () => enter({ id: makeId(), name: 'Guest', email: '', guest: true }),
    signOut: async () => store.clear(),
  };
}
