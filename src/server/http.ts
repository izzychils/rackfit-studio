import 'server-only';
import { cookies, headers } from 'next/headers';
import type { ApiError } from '@/domain/try-on/contract';
import { TryOnError } from '@/domain/try-on/failures';
import { getContainer } from './container';
import type { Caller } from './quota';
import { SESSION_SECONDS } from './session';

const PRODUCTION = process.env.NODE_ENV === 'production';
// The __Host- prefix makes browsers reject the cookie unless it is Secure.
const COOKIE = PRODUCTION ? '__Host-rackfit' : 'rackfit';

export const noStore = { 'cache-control': 'no-store' };

/** Runs a handler and turns anything thrown into the documented error shape. */
export async function respond(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    const failure = error instanceof TryOnError ? error : new TryOnError('INTERNAL', { cause: error });
    if (failure.code === 'INTERNAL') {
      const cause = failure.cause instanceof Error ? failure.cause : undefined;
      getContainer().log.error('unexpected failure', { name: cause?.name, reason: cause?.message });
    }
    const body: ApiError = {
      error: {
        code: failure.code,
        message: failure.message,
        retryable: failure.retryable,
        ...(failure.retryAfterSeconds !== undefined && { retryAfterSeconds: failure.retryAfterSeconds }),
      },
    };
    return Response.json(body, {
      status: failure.status,
      headers: {
        ...noStore,
        ...(failure.retryAfterSeconds !== undefined && { 'retry-after': String(failure.retryAfterSeconds) }),
      },
    });
  }
}

/** Blocks other sites from using a shopper's session to spend credits. */
export async function requireSameOrigin(): Promise<void> {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origin || !host || !URL.canParse(origin) || new URL(origin).host !== host) throw new TryOnError('FORBIDDEN');
}

async function clientId(): Promise<string> {
  const h = await headers();
  const address = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'local';
  return getContainer().sessions.fingerprint(address);
}

export async function readCaller(): Promise<Caller | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  const session = getContainer().sessions.read(token);
  return session ? { sessionId: session.id, clientId: await clientId() } : null;
}

export async function requireCaller(): Promise<Caller> {
  const caller = await readCaller();
  if (!caller) throw new TryOnError('SESSION_REQUIRED');
  return caller;
}

/** Sessions start with the first try-on, so browsing sets no cookie at all. */
export async function ensureCaller(): Promise<Caller> {
  const existing = await readCaller();
  if (existing) return existing;
  const { session, token } = getContainer().sessions.create();
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: PRODUCTION,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
  return { sessionId: session.id, clientId: await clientId() };
}

export async function endSession(): Promise<void> {
  (await cookies()).delete({ name: COOKIE, path: '/', secure: PRODUCTION });
}
