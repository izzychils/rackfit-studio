import { no, ok, paged } from '../replies.ts';
import { forReview } from '../shop/designs.ts';
import { now, state } from '../state.ts';
import type { Ask } from '../types.ts';
import { stats } from './stats.ts';

const settings = () => ({
  ...state.settings,
  currency: 'NGN',
  connected: { paystack: true, paystack_live: false, email: true, pictures: true },
});

function customers({ query }: Ask): Response {
  const text = query.get('search')?.toLowerCase() ?? '';
  const list = state.shoppers
    .filter((s) => [s.name, s.email].join(' ').toLowerCase().includes(text))
    .map(({ id, name, email, phone, created_at }) => {
      const paid = state.orders.filter((o) => o.shopper === id && o.payments.some((p) => p.status === 'success'));
      const total_spent = paid.reduce((sum, o) => sum + o.subtotal + o.delivery_fee, 0);
      return { id, name, email, phone, created_at, paid_orders: paid.length, total_spent };
    });
  return paged('Customers retrieved.', 'customers', list.toReversed(), query);
}

function designs({ path, query, body }: Ask): Response {
  const id = path.split('/')[2];
  if (!id) {
    const status = query.get('status');
    const found = state.designs
      .filter((d) => d.status !== 'draft' && (!status || d.status === status))
      .map(forReview)
      .filter((d) => query.get('reported') !== 'true' || d.open_reports > 0);
    return paged('Designs retrieved.', 'designs', found, query);
  }
  const design = state.designs.find((d) => d.id === id);
  if (!design) return no(404, 'Design not found.');
  const hide = body['action'] === 'hide';
  Object.assign(design, { status: hide ? 'hidden' : 'published', hidden_reason: hide ? body['reason'] : null });
  for (const r of design.reports) r.settled = true;
  return ok('Design reviewed.', forReview(design));
}

/** Settings, customers, drawn tees and photo try-ons. */
export function shop(ask: Ask): Response | null {
  const { path, query } = ask;
  if (path === '/settings') {
    if (ask.method === 'PATCH') Object.assign(state.settings, ask.body, { updated_at: now() });
    return ok('Settings retrieved.', settings());
  }
  if (path === '/customers') return customers(ask);
  if (path.startsWith('/designs')) return designs(ask);
  if (path === '/clothsy/account')
    return ok('Clothsy account retrieved successfully.', {
      mode: 'simulated',
      connected: false,
      credits: null,
      scope: null,
      checked_at: now(),
    });
  if (path === '/try-ons/stats')
    return ok('Try-on statistics retrieved successfully.', stats(state.log, Number(query.get('days') ?? 7)));
  if (path !== '/try-ons') return null;
  const [status, variant, from, to] = ['status', 'variant_id', 'date_from', 'date_to'].map((k) => query.get(k));
  const found = state.log.filter(
    (t) =>
      (!status || t.status === status) &&
      (!variant || t.variant_id === variant) &&
      (!from || t.created_at.slice(0, 10) >= from) &&
      (!to || t.created_at.slice(0, 10) <= to),
  );
  return paged('Try-ons retrieved successfully.', 'try_ons', found, query);
}
