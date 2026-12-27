import { describe, expect, it, vi } from 'vitest';
import { createAuth } from '@/features/auth/client';
import type { callShop } from '@/features/cart/api';
import { ApiFailure } from '@/lib/api';

const ADA = { id: 'u1', name: 'Ada', email: 'ada@example.com', phone: '', address: null, role: null, demo: false };

function make(answer: (path: string, body: unknown) => unknown) {
  let remembered = false;
  const guest = { read: () => remembered, write: (v: boolean) => void (remembered = v), clear: () => void (remembered = false) };
  const call = vi.fn(async (path: string, schema: { parse: (v: unknown) => unknown }, init?: { body?: unknown }) =>
    schema.parse(answer(path, init?.body)),
  );
  return { auth: createAuth(call as unknown as typeof callShop, guest), call, remembered: () => remembered };
}

describe('sign-in', () => {
  it('hands the account over, and stops being a guest', async () => {
    const { auth, remembered } = make(() => ADA);
    await auth.continueAsGuest();
    expect(remembered()).toBe(true);
    expect(await auth.signIn({ email: ' Ada@example.com ', password: 'long enough' })).toMatchObject({
      ok: true,
      account: { name: 'Ada', guest: false },
    });
    expect(remembered()).toBe(false);
  });

  it.each([
    [{ email: 'ada', password: 'long enough' }, 'email'],
    [{ email: 'ada@example.com', password: '' }, 'password'],
  ])('says which box is wrong in %o, without asking the server', async (credentials, field) => {
    const { auth, call } = make(() => ADA);
    expect(await auth.signIn(credentials)).toMatchObject({ ok: false, failures: [{ field }] });
    expect(call).not.toHaveBeenCalled();
  });

  it('puts what the server refused next to its box', async () => {
    const { auth } = make(() => {
      throw new ApiFailure(409, 'There is already an account with this email.', { code: 'EMAIL_TAKEN' });
    });
    const result = await auth.signUp({ name: 'Ada', email: 'ada@example.com', password: 'long enough' });
    expect(result).toEqual({ ok: false, failures: [{ field: 'email', text: 'There is already an account with this email.' }] });
  });

  it('remembers a guest between visits, and forgets them on the way out', async () => {
    const { auth } = make((path) => (path === '/account' ? { account: null, temporary: true } : null));
    expect(await auth.current()).toEqual({ account: null, temporary: true });
    await auth.continueAsGuest();
    expect((await auth.current()).account).toMatchObject({ guest: true });
    await auth.signOut();
    expect((await auth.current()).account).toBeNull();
  });
});
