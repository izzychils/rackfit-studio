import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { Account, Address } from '../../domain/shop/contract/account.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import type { Role } from '../../domain/shop/roles.ts';
import { hashToken, newId, newToken } from './ids.ts';
import type { Shop } from './shop.ts';

export const LOGIN_SECONDS = 30 * 24 * 60 * 60;

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const stretch = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((done, fail) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, key) => (e ? fail(e) : done(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt.${salt.toString('base64url')}.${(await stretch(password, salt)).toString('base64url')}`;
}

export async function checkPassword(password: string, stored: string | null): Promise<boolean> {
  const [, salt = '', key = ''] = stored?.split('.') ?? [];
  // An unknown email takes as long as a wrong password, so neither can be told from the other.
  const expected = Buffer.from(key || 'A'.repeat(43), 'base64url');
  const actual = await stretch(password, Buffer.from(salt || 'AAAAAAAAAAAAAAAAAAAAAA', 'base64url'));
  return expected.length === actual.length && timingSafeEqual(expected, actual) && key !== '';
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: Address | null;
  role: Role | null;
  demo: boolean;
}

const READ_USER = `select u.id, u.name, u.email, u.phone, u.address, u.demo, s.role
  from users u left join staff s on s.user_id = u.id and s.vendor_id = $2`;

export async function register(shop: Shop, input: { name: string; email: string; password: string }): Promise<string> {
  const id = newId('usr');
  const password = await hashPassword(input.password);
  const { count } = await shop.db.query(
    'insert into users (id, email, name, password) values ($1, $2, $3, $4) on conflict (email) do nothing',
    [id, input.email, input.name, password],
  );
  if (count === 0) throw new ShopError('EMAIL_TAKEN');
  return id;
}

export async function logIn(shop: Shop, input: { email: string; password: string }): Promise<string> {
  const { rows } = await shop.db.query<{ id: string; password: string | null }>(
    'select id, password from users where email = $1',
    [input.email],
  );
  const ok = await checkPassword(input.password, rows[0]?.password ?? null);
  if (!ok || !rows[0]) throw new ShopError('WRONG_LOGIN');
  return rows[0].id;
}

/** Returns the token for the cookie. Only its hash is kept. */
export async function openSession(shop: Shop, userId: string): Promise<string> {
  const token = newToken();
  const until = new Date(shop.now().getTime() + LOGIN_SECONDS * 1000);
  await shop.db.query('delete from user_sessions where expires_at < $1', [shop.now()]);
  await shop.db.query('insert into user_sessions (token_hash, user_id, expires_at) values ($1, $2, $3)', [
    hashToken(token),
    userId,
    until,
  ]);
  return token;
}

export const closeSession = (shop: Shop, token: string) =>
  shop.db.query('delete from user_sessions where token_hash = $1', [hashToken(token)]);

export async function whoIs(shop: Shop, token: string | undefined): Promise<Account | null> {
  if (!token) return null;
  const { rows } = await shop.db.query<UserRow>(
    `${READ_USER} join user_sessions t on t.user_id = u.id where t.token_hash = $1 and t.expires_at > $3`,
    [hashToken(token), shop.vendorId, shop.now()],
  );
  return rows[0] ?? null;
}

export async function saveProfile(
  shop: Shop,
  userId: string,
  input: { name: string; phone: string; address: Address | null },
): Promise<void> {
  await shop.db.query('update users set name = $2, phone = $3, address = $4::jsonb where id = $1', [
    userId,
    input.name,
    input.phone,
    input.address ? JSON.stringify(input.address) : null,
  ]);
}
