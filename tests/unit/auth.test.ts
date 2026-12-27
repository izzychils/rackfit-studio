import { afterEach, describe, expect, it, vi } from 'vitest';
import { addressSchema, confirmSchema, profileSchema, registerSchema } from '@/domain/shop/account';
import { authApi } from '@/features/auth/client';
import { safePath } from '@/features/auth/way-back';
import { ApiFailure } from '@/lib/api';
import { isClean, mistakesFrom, mistakesIn } from '@/lib/form';

afterEach(() => vi.unstubAllGlobals());

const refuse = (status: number, code: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ status: 'failure', status_code: status, message: code, data: { code } }, { status })),
  );

describe('signing in', () => {
  const who = { email: 'ada@example.com', password: 'long enough' };

  it('tells an email that was never confirmed from a wrong password', async () => {
    refuse(403, 'EMAIL_NOT_VERIFIED');
    expect(await authApi.signIn(who)).toBeNull();
    refuse(401, 'WRONG_CREDENTIALS');
    await expect(authApi.signIn(who)).rejects.toMatchObject({ code: 'WRONG_CREDENTIALS' });
  });

  it('only ever goes back to a page of this site', () => {
    expect(safePath('/shop/halo-bomber?size=m')).toBe('/shop/halo-bomber?size=m');
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)'])
      expect(safePath(bad)).toBeNull();
  });
});

describe('forms', () => {
  it('say what is wrong with every box at once', () => {
    const found = mistakesIn(registerSchema, { name: '', email: 'ada', password: 'short' });
    expect(Object.keys(found).sort()).toEqual(['email', 'name', 'password']);
    expect(isClean(mistakesIn(registerSchema, { name: 'Ada Obi', email: ' Ada@Example.com ', password: 'long enough' }))).toBe(
      true,
    );
  });

  it('put what the shop refused next to its box, and the rest under the form', () => {
    const errors = [{ field: 'default_address.phone', message: 'Value error, Enter a Nigerian mobile number.' }];
    expect(mistakesFrom(new ApiFailure(422, 'Validation error.', { errors }))).toEqual({
      phone: 'Enter a Nigerian mobile number.',
    });
    expect(mistakesFrom(new ApiFailure(409, 'There is already an account.'))).toEqual({ form: 'There is already an account.' });
  });

  it('take a code and a phone number the way people type them', () => {
    expect(confirmSchema.parse({ email: 'ada@example.com', otp: '123 456' }).otp).toBe('123456');
    const phone = (text: string) => addressSchema.shape.phone.safeParse(text).success;
    expect(['0803 123 4567', '+234 803 123 4567', '(0803) 123-4567'].every(phone)).toBe(true);
    expect(['12345', '0203 123 4567', '+44 7700 900123'].some(phone)).toBe(false);
  });

  it('let a phone number be left out of the profile', () => {
    const read = profileSchema.parse({ name: 'Ada Obi', display_name: '', phone: '', default_address: null });
    expect(read).toMatchObject({ phone: null, default_address: null });
  });
});
