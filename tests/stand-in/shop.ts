import { randomUUID } from 'node:crypto';
import { TRYON_FIELDS } from './rules.ts';
import { failed, no, ok } from './replies.ts';
import type { Job, State } from './state.ts';

const READY_AFTER_MS = 1500;
const LIFE_MS = 23 * 3_600_000;

const view = (job: Job, mode: State['mode']) => {
  const ready = Date.now() - job.createdAt >= READY_AFTER_MS;
  return {
    id: job.id,
    status: ready ? 'ready' : 'pending',
    variant_id: job.variant,
    image_url: ready ? `/api/v1/try-ons/${job.id}/image` : null,
    simulated: mode === 'simulated',
    failure: null,
    created_at: new Date(job.createdAt).toISOString(),
    expires_at: new Date(job.createdAt + LIFE_MS).toISOString(),
  };
};

/** What the public list leaves out: hidden products, and everything only staff should see. */
const publicProducts = (state: State) =>
  state.products
    .filter((p) => p.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ uuid: _uuid, is_active: _active, sort_order: _order, ...p }) => p);

/** The endpoints shoppers use, as the shop's guide describes them. */
export async function shop(state: State, request: Request, path: string): Promise<Response | null> {
  const session = /(?:^|; )rackfit=([\w-]+)/.exec(request.headers.get('cookie') ?? '')?.[1];
  const { method } = request;

  if (path === '/health') return ok('Service is healthy.', { ok: true, photo_try_on: state.mode, cache: 'ok' });
  if (path === '/photo-status')
    return ok('Photo try-on status retrieved successfully.', { mode: state.mode, remaining: state.remaining });
  if (path === '/products') {
    const products = publicProducts(state);
    return ok('Products retrieved successfully.', { products, total: products.length });
  }
  if (path.startsWith('/products/')) {
    const found = publicProducts(state).find((p) => p.id === path.slice(10));
    return found ? ok('Product retrieved successfully.', found) : no(404, 'Product not found.');
  }
  if (path === '/session-media' && method === 'DELETE') {
    const before = state.jobs.length;
    state.jobs = state.jobs.filter((j) => j.session !== session);
    return ok('Session media cleared.', { cleared: before - state.jobs.length });
  }
  if (path === '/try-ons' && method === 'POST') return start(state, request, session);

  const [, id, image] = /^\/try-ons\/([\w-]+)(\/image)?$/.exec(path) ?? [];
  if (!id) return null;
  if (!session) return failed('SESSION_REQUIRED');
  const job = state.jobs.find((j) => j.id === id && j.session === session);
  if (!job) return failed('NOT_FOUND');
  if (!image) return ok('Try-on retrieved successfully.', view(job, state.mode));
  return new Response(job.photo, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' } });
}

async function start(state: State, request: Request, session: string = randomUUID()): Promise<Response> {
  const form = await request.formData();
  const fields = TRYON_FIELDS.safeParse(Object.fromEntries([...form].filter(([, value]) => typeof value === 'string')));
  const photo = form.get('photo');
  if (!fields.success || !(photo instanceof Blob)) return failed('INVALID_REQUEST');
  const cookie = { 'set-cookie': `rackfit=${session}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400` };
  const again = state.jobs.find((j) => j.session === session && j.key === fields.data.idempotency_key);
  if (again) return ok('Try-on started.', view(again, state.mode), 202, cookie);

  if (state.next) {
    const { code, retryAfter } = state.next;
    state.next = null;
    return failed(code, retryAfter);
  }
  const [productId, colourId] = fields.data.variant_id.split('.');
  const product = state.products.find((p) => p.id === productId && p.photo_try_on);
  const colour = product?.colourways.find((c) => c.id === colourId);
  if (!colour?.available || !colour.garment_image_url) return failed('PRODUCT_UNAVAILABLE');
  if (state.remaining === 0) return failed('QUOTA_REACHED');
  state.remaining -= 1;
  const job: Job = {
    id: randomUUID(),
    session,
    key: fields.data.idempotency_key,
    variant: fields.data.variant_id,
    photo: new Uint8Array(await photo.arrayBuffer()),
    createdAt: Date.now(),
  };
  state.jobs.push(job);
  return ok('Try-on started.', view(job, state.mode), 202, cookie);
}
