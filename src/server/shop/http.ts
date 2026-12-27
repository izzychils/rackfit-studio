import 'server-only';
import { cookies, headers } from 'next/headers';
import type { z, ZodType } from 'zod';
import type { Account } from '@/domain/shop/contract/account';
import { ShopError } from '@/domain/shop/errors';
import { can, type Permission, type Role } from '@/domain/shop/roles';
import { successEnvelope } from '@/domain/try-on/wire';
import { getContainer } from '../container';
import { LOGIN_SECONDS, whoIs } from './accounts';
import type { Holder } from './carts';
import { hashToken, newToken } from './ids';
import { getShop } from './open';
import type { Actor, Shop } from './shop';

const PRODUCTION = process.env.NODE_ENV === 'production';
const named = (name: string) => (PRODUCTION ? `__Host-${name}` : name);
const LOGIN = named('rackfit-login');
const CART = named('rackfit-cart');
const CART_SECONDS = 90 * 24 * 60 * 60;
const MAX_JSON_BYTES = 200_000;

const noStore = { 'cache-control': 'no-store' };

export const reply = <T>(data: T, message = 'Done', status = 200): Response =>
  Response.json(successEnvelope(status, message, data), { status, headers: noStore });

function failed(error: ShopError): Response {
  return Response.json(
    {
      status: 'failure',
      status_code: error.status,
      message: error.message,
      data: {
        code: error.code,
        retryable: error.retryable,
        ...(error.fields.length > 0 && { errors: error.fields }),
        ...(error.detail && { detail: error.detail }),
      },
    },
    { status: error.status, headers: noStore },
  );
}

type Context = { params: Promise<Record<string, string>> };
interface Call {
  shop: Shop;
  request: Request;
  params: Record<string, string>;
  query: URLSearchParams;
}
type Handler = (call: Call) => Promise<Response>;

function route(handler: Handler, { writes }: { writes: boolean }) {
  return async (request: Request, { params }: Context): Promise<Response> => {
    try {
      if (writes) requireSameOrigin(request);
      const shop = await getShop();
      return await handler({ shop, request, params: await params, query: new URL(request.url).searchParams });
    } catch (error) {
      if (error instanceof ShopError) {
        if (error.cause instanceof Error)
          getContainer().log.warn('shop request refused', { code: error.code, reason: error.cause.message });
        return failed(error);
      }
      const { name, message } = error as Error;
      getContainer().log.error('unexpected shop failure', { name, reason: message });
      return failed(new ShopError('INTERNAL'));
    }
  };
}

export const read = (handler: Handler) => route(handler, { writes: false });
/** For anything that changes something. Other sites cannot use a shopper's cookies to call it. */
export const write = (handler: Handler) => route(handler, { writes: true });

function requireSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host || !URL.canParse(origin) || new URL(origin).host !== host) throw new ShopError('FORBIDDEN');
}

/** This site's own address, as the browser knows it. Only called after the origin was checked. */
export const originOf = (request: Request): string => request.headers.get('origin')!;

export async function bodyOf<S extends ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) throw new ShopError('INVALID_REQUEST');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ShopError('INVALID_REQUEST');
  }
  return checked(value, schema);
}

export function checked<S extends ZodType>(value: unknown, schema: S): z.output<S> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw new ShopError('INVALID_REQUEST', {
    fields: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
  });
}

/** Slows down guessing. Counts per network address, which is stored as a one-way hash. */
export async function limit(name: string, most: number, seconds: number): Promise<void> {
  const h = await headers();
  const address = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'local';
  const { store, sessions } = getContainer();
  const used = await store.increment(`shop:${name}:${sessions.fingerprint(address)}`, seconds);
  if (used > most) throw new ShopError('TOO_MANY');
}

const cookie = (maxAge: number) => ({ httpOnly: true, secure: PRODUCTION, sameSite: 'lax' as const, path: '/', maxAge });

export async function setLogin(token: string): Promise<void> {
  (await cookies()).set(LOGIN, token, cookie(LOGIN_SECONDS));
}
export async function dropLogin(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(LOGIN)?.value ?? null;
  jar.delete({ name: LOGIN, path: '/', secure: PRODUCTION });
  return token;
}
export async function dropCart(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(CART)?.value ?? null;
  if (token) jar.delete({ name: CART, path: '/', secure: PRODUCTION });
  return token;
}
export const cartToken = async (): Promise<string | null> => (await cookies()).get(CART)?.value ?? null;

export const readAccount = async (shop: Shop): Promise<Account | null> => whoIs(shop, (await cookies()).get(LOGIN)?.value);

export async function requireAccount(shop: Shop): Promise<Account> {
  const account = await readAccount(shop);
  if (!account) throw new ShopError('SIGN_IN_REQUIRED');
  return account;
}

export interface Visitor {
  account: Account | null;
  holder: Holder;
  /** Who designs belong to. */
  owner: string;
}

/** Whoever is asking. `start` hands a new guest a cart cookie; just looking never does. */
export async function visitorOf(shop: Shop, { start = false } = {}): Promise<Visitor> {
  const account = await readAccount(shop);
  if (account) return { account, holder: { userId: account.id, token: null }, owner: account.id };
  let token = await cartToken();
  if (!token && start) {
    token = newToken();
    (await cookies()).set(CART, token, cookie(CART_SECONDS));
  }
  return { account: null, holder: { userId: null, token }, owner: token ? hashToken(token) : '' };
}

export interface Staff {
  account: Account;
  role: Role;
  actor: Actor;
}

/** The only gate to the dashboard. Hiding a button is not one. */
export async function requireStaff(shop: Shop, permission: Permission): Promise<Staff> {
  const account = await requireAccount(shop);
  if (!account.role || (account.demo && !demoAllowed(shop))) throw new ShopError('NOT_ALLOWED');
  if (!can(account.role, permission)) throw new ShopError('NOT_ALLOWED');
  return { account, role: account.role, actor: { id: account.id, name: account.name } };
}

/** Made-up staff can look around while the shop has no real database, or when somebody switched it on. */
export const demoAllowed = (shop: Shop): boolean => getContainer().env.SHOP_DEMO_ADMIN ?? shop.db.keeps !== 'durable';

export function pageOfQuery(query: URLSearchParams): { page: number; size: number } {
  const page = Number(query.get('page') ?? 0);
  return { page: Number.isInteger(page) && page >= 0 && page < 10_000 ? page : 0, size: 20 };
}
