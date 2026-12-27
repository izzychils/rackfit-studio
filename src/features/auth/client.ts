import { z } from 'zod';
import { accountSchema, leaveSchema, loginSchema, profileSchema, registerSchema, visitSchema } from '@/domain/shop/contract';
import type { Account as ShopAccount } from '@/domain/shop/contract';
import { callShop, nothing } from '@/features/cart/api';
import { ApiFailure } from '@/lib/api';
import { storedValue, type StoredValue } from '@/lib/storage';
import type { Account, AuthClient, AuthFailure, AuthResult } from './types';

const GUEST: Account = { id: 'guest', name: 'Guest', email: '', phone: '', address: null, role: null, demo: false, guest: true };

const member = (account: ShopAccount): AuthResult => ({ ok: true, account: { ...account, guest: false } });

function refused(error: unknown): AuthResult {
  if (!(error instanceof ApiFailure)) throw error;
  if (error.fields.length > 0) return { ok: false, failures: error.fields.map((f) => ({ field: f.field, text: f.message })) };
  const field = error.code === 'EMAIL_TAKEN' ? 'email' : null;
  return { ok: false, failures: [{ field, text: error.message }] };
}

/** The same rules the server uses, checked first so a typing mistake needs no trip. */
function mistakes(schema: z.ZodType, input: unknown): AuthFailure[] {
  const read = schema.safeParse(input);
  if (read.success) return [];
  const seen = new Map(read.error.issues.map((i) => [i.path.join('.'), i.message] as const).reverse());
  return [...seen].map(([field, text]) => ({ field, text })).reverse();
}

/** Accounts kept by this shop's own server. The session is a cookie that scripts cannot read. */
export function createAuth(
  call: typeof callShop = callShop,
  guest: StoredValue<boolean> = storedValue('rackfit.guest', z.boolean(), false),
): AuthClient {
  const send = async (schema: z.ZodType, path: string, method: string, input: unknown): Promise<AuthResult> => {
    const failures = mistakes(schema, input);
    if (failures.length > 0) return { ok: false, failures };
    try {
      const account = await call(path, accountSchema, { method, body: input });
      guest.clear();
      return member(account);
    } catch (error) {
      return refused(error);
    }
  };
  return {
    current: async () => {
      const { account, temporary } = await call('/account', visitSchema);
      if (account) return { account: { ...account, guest: false }, temporary };
      return { account: guest.read() ? GUEST : null, temporary };
    },
    signIn: (credentials) => send(loginSchema, '/account/login', 'POST', credentials),
    signUp: (details) => send(registerSchema, '/account/register', 'POST', details),
    saveProfile: (profile) => send(profileSchema, '/account', 'PATCH', profile),
    continueAsGuest: async () => {
      guest.write(true);
      return { ok: true, account: GUEST };
    },
    signOut: async () => {
      guest.clear();
      await call('/account/logout', nothing, { method: 'POST' }).catch(() => undefined);
    },
    leave: async (password) => {
      const [mistake] = mistakes(leaveSchema, { password });
      if (mistake) return mistake;
      try {
        await call('/account', nothing, { method: 'DELETE', body: { password } });
        guest.clear();
        return null;
      } catch (error) {
        const result = refused(error);
        return result.ok ? null : (result.failures[0] ?? { field: null, text: 'That did not work. Try again.' });
      }
    },
  };
}

/** The one place that decides which sign-in service the app uses. */
export const auth: AuthClient = createAuth();
