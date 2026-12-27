import { randomInt, randomUUID } from 'node:crypto';
import { invalid, no, ok, refuse, signInFirst } from '../replies.ts';
import { now, state } from '../state.ts';
import type { Address, Ask, Picked, Shopper } from '../types.ts';

const HOUR = 3_600_000;

const publicShopper = ({ id, name, display_name, email, phone, email_verified, default_address, created_at }: Shopper) => ({
  id,
  name,
  display_name: display_name || name.split(' ')[0],
  email,
  phone,
  email_verified,
  default_address,
  created_at,
});

const pass = (kind: 'a' | 'r', s: Shopper, hours: number) => `${kind}.${s.id}.${s.round}.${Date.now() + hours * HOUR}`;
function holder(token: string | undefined, kind: 'a' | 'r'): Shopper | null {
  const [type, id, round, until] = token?.split('.') ?? [];
  const found = type === kind && Number(until) > Date.now() ? state.shoppers.find((s) => s.id === id) : undefined;
  return found && String(found.round) === round ? found : null;
}
/** Who is asking, going by the cookie that lasts an hour. */
export const asking = (ask: Ask) => holder(ask.cookies['rackfit_access'], 'a');

function withSession(response: Response, s: Shopper | null): Response {
  const cookie = (name: string, value: string, path: string, seconds: number) =>
    response.headers.append(
      'set-cookie',
      `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${value ? seconds : 0}`,
    );
  cookie('rackfit_access', s ? pass('a', s, 1) : '', '/', 3600);
  cookie('rackfit_refresh', s ? pass('r', s, 168) : '', '/api/v1/auth', 604_800);
  return response;
}
const signedIn = (message: string, s: Shopper) =>
  withSession(ok(message, { token_type: 'bearer', expires_in: 3600, customer: publicShopper(s) }), s);

function sendCode(s: Shopper): void {
  s.code = String(randomInt(100_000, 1_000_000));
  console.warn(`Code for ${s.email}: ${s.code}`);
}

const PHONE = /^(\+?234|0)([789][01]\d{8})$/;
const toPhone = (value: unknown) => {
  const [, , digits] = PHONE.exec(String(value ?? '').replace(/[\s()-]/g, '')) ?? [];
  return digits ? `+234${digits}` : null;
};

function auth(ask: Ask): Response | null {
  const { body } = ask;
  const found = state.shoppers.find((s) => s.email === String(body['email'] ?? '').toLowerCase());
  const rightCode = () => {
    if (!found?.code || found.code !== body['otp']) return false;
    found.code = null;
    return true;
  };
  switch (ask.path) {
    case '/auth/register': {
      if (String(body['password']).length < 8) return invalid({ password: 'Password must be at least 8 characters.' });
      if (found?.email_verified) return refuse(409, 'EMAIL_TAKEN', 'There is already an account with this email.');
      const made: Shopper = {
        id: randomUUID(),
        name: String(body['name']),
        display_name: '',
        email: String(body['email']).toLowerCase(),
        password: String(body['password']),
        phone: null,
        default_address: null,
        created_at: now(),
        email_verified: false,
        code: null,
        resetToken: null,
        round: 1,
        measurements: null,
        saved: [],
        cart: [],
        triesLeft: 3,
      };
      state.shoppers = [...state.shoppers.filter((s) => s !== found), made];
      sendCode(made);
      return ok('We sent you a code.', { email: made.email }, 201);
    }
    case '/auth/verify-email':
      if (!found || !rightCode()) return refuse(400, 'INVALID_CODE', 'That code is wrong or has expired.');
      found.email_verified = true;
      return signedIn('Email confirmed. You are signed in.', found);
    case '/auth/resend-otp':
    case '/auth/forgot-password':
      // The same words whether or not there is an account.
      if (found) sendCode(found);
      return ok('If there is an account, a code is on its way.', {});
    case '/auth/login':
      if (!found || found.password !== body['password'])
        return refuse(401, 'WRONG_CREDENTIALS', 'That email and password do not match.');
      if (!found.email_verified) return refuse(403, 'EMAIL_NOT_VERIFIED', 'Confirm your email first.');
      return signedIn('Signed in.', found);
    case '/auth/refresh': {
      const s = holder(ask.cookies['rackfit_refresh'], 'r');
      return s ? signedIn('Session renewed.', s) : withSession(refuse(401, 'SESSION_ENDED', 'Sign in again.'), null);
    }
    case '/auth/logout':
      return withSession(ok('Signed out.', {}), null);
    case '/auth/verify-reset-otp':
      if (!found || !rightCode()) return refuse(400, 'INVALID_CODE', 'That code is wrong or has expired.');
      found.resetToken = randomUUID();
      return ok('Choose a new password.', { reset_token: found.resetToken });
    case '/auth/reset-password': {
      const s = state.shoppers.find((x) => x.resetToken !== null && x.resetToken === body['reset_token']);
      if (!s) return refuse(400, 'RESET_EXPIRED', 'That took too long. Ask for a new code.');
      Object.assign(s, { password: body['new_password'], resetToken: null, email_verified: true, round: s.round + 1 });
      return withSession(ok('Password changed. Sign in.', {}), null);
    }
    case '/auth/change-password': {
      const me = asking(ask);
      if (!me) return signInFirst();
      if (me.password !== body['current_password']) return refuse(400, 'WRONG_CREDENTIALS', 'That is not your password.');
      Object.assign(me, { password: body['new_password'], round: me.round + 1 });
      return withSession(ok('Password changed.', {}), me);
    }
    default:
      return null;
  }
}

const samePiece = (a: Picked, b: Picked) => a.product_id === b.product_id && a.colour_id === b.colour_id;
const put = (list: Picked[], p: Picked) => [
  { product_id: p.product_id, colour_id: p.colour_id, size_id: p.size_id },
  ...list.filter((x) => !samePiece(x, p)),
];

/** Accounts, and what each of them keeps. */
export function accounts(ask: Ask): Response | null {
  const { path, method, body } = ask;
  if (path.startsWith('/auth/')) return auth(ask);
  if (!path.startsWith('/me')) return null;
  const me = asking(ask);
  if (!me) return signInFirst();

  if (path === '/me') {
    if (method === 'PATCH') {
      const next = { ...body };
      if (next['phone']) next['phone'] = toPhone(next['phone']);
      if (next['phone'] === null && body['phone']) return invalid({ phone: 'Enter a Nigerian mobile number.' });
      if (next['default_address'])
        next['default_address'] = {
          ...(next['default_address'] as Address),
          phone: toPhone((next['default_address'] as Address).phone)!,
        };
      Object.assign(me, next);
    }
    return ok('Profile retrieved.', publicShopper(me));
  }
  if (path === '/me/measurements') {
    if (method === 'PUT') me.measurements = body;
    if (method === 'DELETE') me.measurements = null;
    return ok('Measurements retrieved.', { measurements: me.measurements });
  }
  if (path.startsWith('/me/saved')) {
    const [, , , product, colour] = path.split('/');
    if (path === '/me/saved/sync') for (const p of (body['items'] as Picked[]).toReversed()) me.saved = put(me.saved, p);
    else if (method === 'POST') me.saved = put(me.saved, body as unknown as Picked);
    else if (method === 'DELETE')
      me.saved = product ? me.saved.filter((p) => p.product_id !== product || p.colour_id !== colour) : [];
    return ok('Saved pieces retrieved.', { saved: me.saved, total: me.saved.length });
  }
  return no(404, 'Not Found');
}
