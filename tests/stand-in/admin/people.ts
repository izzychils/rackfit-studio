import { randomUUID } from 'node:crypto';
import { invalid, no, ok } from '../replies.ts';
import { now, state } from '../state.ts';
import type { Admin, Ask } from '../types.ts';

const show = ({ password: _password, ...admin }: Admin) => admin;

/** Tokens are the admin's id and a use-by time. Good enough for one computer. */
const tokensFor = (id: string) => ({
  access_token: `access.${id}.${Date.now() + 3_600_000}`,
  refresh_token: `refresh.${id}.${Date.now() + 7 * 86_400_000}`,
  token_type: 'bearer',
  expires_in: 3600,
});
function holder(token: string | null, kind: 'access' | 'refresh') {
  const [type, id, until] = token?.split('.') ?? [];
  return type === kind && Number(until) > Date.now() ? state.admins.find((a) => a.id === id && a.is_active) : undefined;
}
export const whoIs = (ask: Ask) => holder(ask.bearer, 'access');

/** Signing in, one's own details, and the team. The first two need no token. */
export function people({ path, method, body }: Ask, me: Admin | undefined): Response | null {
  if (!path.startsWith('/auth/')) return null;
  if (path === '/auth/login') {
    const found = state.admins.find((a) => a.email === body['email'] && a.password === body['password']);
    if (!found) return no(401, 'Invalid email or password.');
    if (!found.is_active) return no(403, 'This account has been deactivated.');
    found.last_login = now();
    return ok('Login successful.', { ...tokensFor(found.id), admin: show(found) });
  }
  if (path === '/auth/refresh') {
    const found = holder(body['refresh_token'] as string, 'refresh');
    return found ? ok('Token refreshed.', tokensFor(found.id)) : no(401, 'Invalid or expired token.');
  }
  if (!me) return no(401, 'Could not validate credentials.');
  if (path === '/auth/profile') {
    if (method === 'PATCH') Object.assign(me, body);
    return ok('Profile retrieved successfully.', show(me));
  }
  if (path === '/auth/change-password') {
    if (body['current_password'] !== me.password) return no(400, 'Current password is incorrect.');
    if (body['new_password'] !== body['confirm_new_password']) return no(400, 'The new passwords do not match.');
    me.password = String(body['new_password']);
    return ok('Password changed successfully.');
  }
  return team(me, method, path, body);
}

function team(me: Admin, method: string, path: string, body: Ask['body']): Response {
  if (!me.is_super_admin) return no(403, 'Super admin access required.');
  if (path === '/auth/admins' && method === 'GET')
    return ok('Admins retrieved successfully.', { admins: state.admins.map(show), total: state.admins.length });
  if (path === '/auth/admins') {
    if (String(body['password']).length < 10) return invalid({ password: 'Password must be at least 10 characters.' });
    if (state.admins.some((a) => a.email === body['email'])) return no(409, 'An admin with this email already exists.');
    const added = {
      is_super_admin: false,
      ...body,
      id: randomUUID(),
      is_active: true,
      last_login: null,
      created_at: now(),
    } as unknown as Admin;
    state.admins.push(added);
    return ok('Admin created successfully.', show(added), 201);
  }
  const [, id, verb] = /^\/auth\/admins\/([\w-]+)\/(activate|deactivate)$/.exec(path) ?? [];
  const found = state.admins.find((a) => a.id === id);
  if (!found) return no(404, 'Admin not found.');
  if (found === me) return no(400, 'You cannot deactivate your own account.');
  found.is_active = verb === 'activate';
  return ok('Admin updated successfully.', show(found));
}
