import type { Address } from '../../domain/shop/contract/account.ts';
import type { QuoteBody } from '../../domain/shop/contract/checkout.ts';
import type { DesignDocument } from '../../domain/shop/contract/design.ts';
import type { Order, OrderSummary } from '../../domain/shop/contract/order.ts';
import type { Queryable } from '../db/types.ts';
import { STORE, type Shop } from './shop.ts';

interface SummaryRow extends Omit<OrderSummary, 'createdAt' | 'pictures'> {
  createdAt: Date;
  pictures: (string | null)[];
}

const SUMMARY = `select o.id, o.number, o.access_token as token, o.name, o.total_kobo as "totalKobo", o.currency,
  o.payment_status as "paymentStatus", o.status, o.practice, o.created_at as "createdAt", o.eta_from as "etaFrom", o.eta_to as "etaTo",
  (select coalesce(sum(quantity), 0)::int from order_lines where order_id = o.id) as pieces,
  (select coalesce(json_agg(picture order by position), '[]') from order_lines where order_id = o.id) as pictures from orders o`;

const toSummary = (row: SummaryRow): OrderSummary => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  pictures: row.pictures.filter((p) => p !== null).slice(0, 4),
});

export async function ordersOf(shop: Shop, userId: string): Promise<OrderSummary[]> {
  const { rows } = await shop.db.query<SummaryRow>(`${SUMMARY} where o.user_id = $1 order by o.created_at desc limit 50`, [
    userId,
  ]);
  return rows.map(toSummary);
}

/** `text` is matched against the number, the name and the email. */
export async function searchOrders(
  shop: Shop,
  { view, text, page, size }: { view: string; text: string; page: number; size: number },
): Promise<{ rows: OrderSummary[]; total: number }> {
  const views: Record<string, string> = {
    all: 'true',
    prepare: `o.payment_status = 'paid' and o.status in ('new', 'processing')`,
    dispatched: `o.status = 'dispatched'`,
    delivered: `o.status = 'delivered'`,
    unpaid: `o.payment_status in ('pending', 'failed', 'expired')`,
    check: `o.payment_status = 'review'`,
  };
  const where = `where o.vendor_id = $1 and ${views[view] ?? 'true'}
    and ($2 = '' or o.number ilike '%' || $2 || '%' or o.name ilike '%' || $2 || '%' or o.email ilike '%' || $2 || '%')`;
  const search = text.trim().replace(/[%_\\]/g, '\\$&');
  const [found, count] = await Promise.all([
    shop.db.query<SummaryRow>(`${SUMMARY} ${where} order by o.created_at desc limit $3 offset $4`, [
      shop.vendorId,
      search,
      size,
      page * size,
    ]),
    shop.db.query<{ total: number }>(`select count(*)::int as total from orders o ${where}`, [shop.vendorId, search]),
  ]);
  return { rows: found.rows.map((r) => ({ ...toSummary(r), token: null })), total: count.rows[0]?.total ?? 0 };
}

interface FullRow extends SummaryRow {
  email: string;
  phone: string;
  address: Address;
  quote: QuoteBody;
  heldUntil: Date | null;
  holdsStock: boolean;
  paidAt: Date | null;
  version: number;
}

type Find = { token: string } | { id: string };

/** The whole order. `staff` adds notes the buyer does not see, and links to the artwork. */
export async function readOrder(shop: Shop, find: Find, staff: boolean): Promise<Order | null> {
  const { db } = shop;
  const [column, value] = 'token' in find ? ['access_token', find.token] : ['id', find.id];
  const { rows } = await db.query<FullRow>(
    `${SUMMARY.replace(
      'select o.id,',
      `select o.id, o.email, o.phone, o.address, o.quote, o.reserved_until as "heldUntil", o.holds_stock as "holdsStock",
       o.paid_at as "paidAt", o.version,`,
    )} where o.${column} = $1 and o.vendor_id = $2`,
    [value, shop.vendorId],
  );
  const row = rows[0];
  if (!row) return null;
  const [lines, events, store] = await Promise.all([
    db.query<Omit<Order['lines'][number], 'artwork'> & { document: DesignDocument | null }>(
      `select l.id, l.product_id as "productId", l.sku, l.name, l.color, l.size, l.material, l.picture, l.quantity, l.unit_kobo as "unitKobo",
        l.design_id as "designId", l.design_fee_kobo as "designFeeKobo", d.document
       from order_lines l left join designs d on d.id = l.design_id where l.order_id = $1 order by l.position`,
      [row.id],
    ),
    db.query<{ id: number; kind: string; message: string; actor: string; at: Date }>(
      `select id, kind, message, actor, created_at as at from order_events where order_id = $1 and (for_buyer or $2) order by id`,
      [row.id, staff],
    ),
    readSupport(db),
  ]);
  const { quote, heldUntil, holdsStock, paidAt, ...rest } = row;
  return {
    ...toSummary(rest),
    email: row.email,
    phone: row.phone,
    address: row.address,
    version: row.version,
    delivery: { name: quote.delivery.name, feeKobo: quote.delivery.feeKobo },
    code: quote.code,
    tax: quote.tax,
    totals: quote.totals,
    heldUntil: holdsStock && heldUntil ? heldUntil.toISOString() : null,
    paidAt: paidAt?.toISOString() ?? null,
    support: store,
    events: events.rows.map((e) => ({ ...e, actor: staff ? e.actor : '', at: e.at.toISOString() })),
    lines: lines.rows.map(({ document, ...l }) => ({
      ...l,
      artwork: staff
        ? Object.entries(document?.sides ?? {}).flatMap(([side, s]) =>
            s?.artworkId ? [{ side, url: shop.links.link(s.artworkId, shop.now()) }] : [],
          )
        : [],
    })),
  };
}

async function readSupport(db: Queryable): Promise<Order['support']> {
  const { rows } = await db.query<Order['support']>(
    'select support_email as email, support_phone as phone from stores where id = $1',
    [STORE],
  );
  return rows[0] ?? { email: '', phone: '' };
}
