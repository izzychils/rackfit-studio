import { randomUUID } from 'node:crypto';
import type { AdminProduct } from '../../src/features/admin/service/api/schemas.ts';
import { invalid, no, ok } from './replies.ts';
import { PICTURE, toColourway, toProduct, withPhotoFlag, type State } from './state.ts';
import { stats } from './stats.ts';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
type Body = Record<string, unknown> & { id?: string; name?: string; label?: string };

const publicAdmin = ({ password: _password, ...admin }: State['admins'][number]) => admin;

function page<T>(items: readonly T[], query: URLSearchParams) {
  const size = Math.min(100, Number(query.get('page_size') ?? 20));
  const at = Math.max(1, Number(query.get('page') ?? 1));
  return {
    items: items.slice((at - 1) * size, at * size),
    pagination: { page: at, page_size: size, total: items.length, total_pages: Math.ceil(items.length / size) },
  };
}

/** Tokens are the admin's id and a use-by time. Good enough for one computer. */
const tokensFor = (id: string) => ({
  access_token: `access.${id}.${Date.now() + 3_600_000}`,
  refresh_token: `refresh.${id}.${Date.now() + 7 * 86_400_000}`,
  token_type: 'bearer',
  expires_in: 3600,
});
function holder(state: State, token: string | null | undefined, kind: 'access' | 'refresh') {
  const [type, id, until] = token?.split('.') ?? [];
  return type === kind && Number(until) > Date.now() ? state.admins.find((a) => a.id === id && a.is_active) : undefined;
}

/** The endpoints the dashboard uses, as the admin guide describes them. */
export async function admin(state: State, request: Request, path: string, query: URLSearchParams): Promise<Response | null> {
  const { method } = request;
  const upload = path.endsWith('/garment-image');
  const body = (method === 'POST' || method === 'PATCH') && !upload ? ((await request.json().catch(() => ({}))) as Body) : {};
  if (path === '/auth/login') {
    const found = state.admins.find((a) => a.email === body['email'] && a.password === body['password']);
    if (!found) return no(401, 'Invalid email or password.');
    if (!found.is_active) return no(403, 'This account has been deactivated.');
    found.last_login = new Date().toISOString();
    return ok('Login successful.', { ...tokensFor(found.id), admin: publicAdmin(found) });
  }
  if (path === '/auth/refresh') {
    const found = holder(state, body['refresh_token'] as string, 'refresh');
    return found ? ok('Token refreshed.', tokensFor(found.id)) : no(401, 'Invalid or expired token.');
  }
  const me = holder(state, request.headers.get('authorization')?.replace('Bearer ', ''), 'access');
  if (!me) return no(401, 'Could not validate credentials.');

  if (path === '/auth/profile') {
    if (method === 'PATCH') Object.assign(me, body);
    return ok('Profile retrieved successfully.', publicAdmin(me));
  }
  if (path === '/auth/change-password') {
    if (body['current_password'] !== me.password) return no(400, 'Current password is incorrect.');
    me.password = String(body['new_password']);
    return ok('Password changed successfully.', {});
  }
  if (path.startsWith('/auth/admins')) return team(state, me.id, method, path, body);
  if (path === '/clothsy/account')
    return ok('Clothsy account retrieved successfully.', {
      mode: state.mode,
      connected: state.mode !== 'off',
      credits: state.credits,
      scope: 'try-on',
    });
  if (path === '/try-ons/stats')
    return ok('Try-on statistics retrieved successfully.', stats(state, Number(query.get('days') ?? 7)));
  if (path === '/try-ons') {
    const wanted = query.get('status');
    if (wanted && !['pending', 'ready', 'failed'].includes(wanted)) return no(400, 'status must be pending, ready or failed.');
    const { items, pagination } = page(
      state.log.filter(
        (t) =>
          (!wanted || t.status === wanted || (wanted === 'ready' && t.status === 'expired')) &&
          (!query.get('variant_id') || t.variant_id === query.get('variant_id')),
      ),
      query,
    );
    return ok('Try-ons retrieved successfully.', { try_ons: items, pagination });
  }
  return path.startsWith('/products') ? products(state, request, path, query, body) : null;
}

function team(state: State, me: string, method: string, path: string, body: Body): Response | null {
  if (!state.admins.find((a) => a.id === me)?.is_super_admin) return no(403, 'Super admin access required.');
  if (path === '/auth/admins' && method === 'GET')
    return ok('Admins retrieved successfully.', { admins: state.admins.map(publicAdmin), total: state.admins.length });
  if (path === '/auth/admins') {
    if (String(body['password']).length < 10) return invalid({ password: 'Password must be at least 10 characters.' });
    if (state.admins.some((a) => a.email === body['email'])) return no(409, 'An admin with this email already exists.');
    const added = { is_super_admin: false, ...body, id: randomUUID(), is_active: true, last_login: null, created_at: null };
    state.admins.push(added as unknown as State['admins'][number]);
    return ok('Admin created successfully.', publicAdmin(state.admins.at(-1)!), 201);
  }
  const [, id, verb] = /^\/auth\/admins\/([\w-]+)\/(activate|deactivate)$/.exec(path) ?? [];
  const found = state.admins.find((a) => a.id === id);
  if (!found) return no(404, 'Admin not found.');
  if (found.id === me) return no(400, 'You cannot deactivate your own account.');
  found.is_active = verb === 'activate';
  return ok('Admin updated successfully.', publicAdmin(found));
}

async function products(
  state: State,
  request: Request,
  path: string,
  query: URLSearchParams,
  body: Body,
): Promise<Response | null> {
  const { method } = request;
  const [, , id, , colourId, image] = path.split('/');
  if (!id) {
    if (method === 'GET') {
      const text = query.get('search')?.toLowerCase() ?? '';
      const active = query.get('is_active');
      const { items, pagination } = page(
        state.products
          .filter((p) => [p.id, p.name, p.category].join(' ').toLowerCase().includes(text))
          .filter((p) => active === null || String(p.is_active) === active)
          .sort((a, b) => a.sort_order - b.sort_order),
        query,
      );
      return ok('Products retrieved successfully.', { products: items, pagination });
    }
    if (!SLUG.test(String(body.id)))
      return invalid({ id: 'Use lowercase letters, digits and single dashes, e.g. halo-bomber (max 64).' });
    if (state.products.some((p) => p.id === body.id)) return no(409, `A product with id '${body.id}' already exists.`);
    const { colourways = [], ...rest } = body as Body & { colourways?: { id: string; label: string }[] };
    const made = toProduct(
      rest as { id: string; name: string },
      colourways.map((c) => toColourway(body.id!, c)),
    );
    state.products.push(made);
    return ok('Product created successfully.', made, 201);
  }

  const index = state.products.findIndex((p) => p.id === id || p.uuid === id);
  const product = state.products[index];
  if (!product) return no(404, 'Product not found.');
  const save = (next: AdminProduct) => (state.products[index] = withPhotoFlag(next));
  if (!path.includes('/colourways')) {
    if (method === 'DELETE') {
      state.products.splice(index, 1);
      return ok('Product deleted successfully.', {});
    }
    return ok('Product retrieved successfully.', method === 'PATCH' ? save({ ...product, ...body } as AdminProduct) : product);
  }
  if (!colourId) {
    if (product.colourways.some((c) => c.id === body.id)) return no(409, `This product already has a colourway '${body.id}'.`);
    const added = toColourway(product.id, body as { id: string; label: string });
    save({ ...product, colourways: [...product.colourways, added] });
    return ok('Colourway created successfully.', added, 201);
  }
  const colour = product.colourways.find((c) => c.id === colourId);
  if (!colour) return no(404, 'Colourway not found.');
  if (method === 'DELETE' && !image) {
    save({ ...product, colourways: product.colourways.filter((c) => c !== colour) });
    return ok('Colourway deleted successfully.', {});
  }
  const next = { ...colour, ...body };
  let details = {};
  if (image && method === 'DELETE') next.garment_image_url = null;
  if (image && method === 'POST') {
    const file = (await request.formData()).get('file');
    if (!(file instanceof Blob)) return no(400, 'Send the picture in a field called file.');
    next.garment_image_url = `${PICTURE}/${colour.variant_id}.png`;
    details = { image: { width: 900, height: 900, format: 'png', bytes: file.size } };
  }
  save({ ...product, colourways: product.colourways.map((c) => (c === colour ? next : c)) });
  return ok('Colourway updated successfully.', { ...next, ...details });
}
