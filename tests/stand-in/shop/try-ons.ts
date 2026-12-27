import { randomUUID } from 'node:crypto';
import { CONSENT_VERSION } from '../../../src/domain/try-on/contract.ts';
import { failed, ok } from '../replies.ts';
import { productOf, state } from '../state.ts';
import type { Ask, Job, Shopper } from '../types.ts';
import { asking } from './accounts.ts';

const READY_AFTER_MS = 1500;
const LIFE_MS = 23 * 3_600_000;

const view = (job: Job) => {
  const ready = Date.now() - job.at >= READY_AFTER_MS;
  return {
    id: job.id,
    status: ready ? 'ready' : 'pending',
    variant_id: job.variant,
    image_url: ready ? `/api/v1/try-ons/${job.id}/image` : null,
    // Nothing here may ever pass for a real one.
    simulated: true,
    failure: null,
    created_at: new Date(job.at).toISOString(),
    expires_at: new Date(job.at + LIFE_MS).toISOString(),
  };
};

/** Whether this colour, or this design, can go on a photo right now. */
function offered(variant: string): boolean {
  const [product, colour] = variant.split('.');
  if (product === 'design') return state.designs.some((d) => d.id === colour && d.status === 'published');
  const found = productOf(product ?? '');
  const one = found?.colorways.find((c) => c.id === colour);
  return Boolean(found?.isActive && found.modes.includes('photo') && one?.available && one.photo);
}

async function start(me: Shopper, form: FormData): Promise<Response> {
  const text = (name: string) => String(form.get(name) ?? '');
  if (text('adult') !== 'true' || text('photo_rights') !== 'true' || text('consent_version') !== CONSENT_VERSION)
    return failed('CONSENT_REQUIRED');
  const again = state.jobs.find((j) => j.shopper === me.id && j.key === text('idempotency_key'));
  if (again) return ok('Try-on started.', view(again), 202);
  const variant = text('variant_id');
  const before = state.jobs.find((j) => j.shopper === me.id && j.id === text('previous_try_on_id'));
  const sent = form.get('photo');
  const photo = sent instanceof Blob ? new Uint8Array(await sent.arrayBuffer()) : before?.photo;
  if (!photo || !text('idempotency_key')) return failed('INVALID_REQUEST');
  if (!offered(variant)) return failed('PRODUCT_UNAVAILABLE');
  if (me.triesLeft === 0) return failed('QUOTA_REACHED');
  me.triesLeft -= 1;
  const design = state.designs.find((d) => variant === `design.${d.id}`);
  if (design) design.try_ons += 1;
  const job: Job = { id: randomUUID(), shopper: me.id, key: text('idempotency_key'), variant, photo, at: Date.now() };
  state.jobs.push(job);
  return ok('Try-on started.', view(job), 202);
}

/** Photo try-on, which hands the photo straight back instead of dressing anybody. */
export async function tryOns(ask: Ask): Promise<Response | null> {
  const me = asking(ask);
  if (ask.path === '/photo-status')
    return ok('Photo try-on status retrieved successfully.', {
      mode: 'simulated',
      remaining: me ? me.triesLeft : 0,
      sign_in_required: !me,
    });
  if (ask.path === '/session-media') {
    if (!me) return failed('SESSION_REQUIRED');
    const before = state.jobs.length;
    state.jobs = state.jobs.filter((j) => j.shopper !== me.id);
    return ok('Session media cleared.', { cleared: before - state.jobs.length });
  }
  if (!ask.path.startsWith('/try-ons')) return null;
  if (!me) return failed('SESSION_REQUIRED');
  if (ask.path === '/try-ons') return ask.form ? start(me, ask.form) : failed('INVALID_REQUEST');
  const [, , id, image] = ask.path.split('/');
  const job = state.jobs.find((j) => j.id === id && j.shopper === me.id);
  if (!job) return failed('NOT_FOUND');
  if (!image) return ok('Try-on retrieved successfully.', view(job));
  return new Response(job.photo, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' } });
}
