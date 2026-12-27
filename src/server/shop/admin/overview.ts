import type { Overview } from '../../../domain/shop/contract/admin.ts';
import { isoDay } from '../../../domain/shop/delivery.ts';
import { searchOrders } from '../orders.ts';
import type { Shop } from '../shop.ts';
import { lowStock } from './variants.ts';

const DAYS = 14;

export async function readOverview(shop: Shop, { orders }: { orders: boolean }): Promise<Overview> {
  const { db, vendorId } = shop;
  // Money that moved and money that did not are never added together.
  const practice = shop.payments?.mode === 'practice';
  const [totals, published, days, low, recent] = await Promise.all([
    db.query<Pick<Overview, 'salesKobo' | 'paidOrders' | 'practiceOrders' | 'toPrepare' | 'toCheck'>>(
      `select coalesce(sum(total_kobo) filter (where payment_status = 'paid' and status <> 'cancelled' and practice = $2), 0)::bigint as "salesKobo",
        count(*) filter (where payment_status = 'paid' and status <> 'cancelled' and practice = $2)::int as "paidOrders",
        count(*) filter (where payment_status = 'paid' and practice)::int as "practiceOrders",
        count(*) filter (where payment_status = 'paid' and status in ('new', 'processing'))::int as "toPrepare",
        count(*) filter (where payment_status = 'review')::int as "toCheck" from orders where vendor_id = $1`,
      [vendorId, practice],
    ),
    db.query<{ n: number }>(`select count(*)::int as n from products where vendor_id = $1 and status = 'published'`, [vendorId]),
    db.query<{ day: string; kobo: number; orders: number }>(
      `select (paid_at at time zone 'Africa/Lagos')::date as day, sum(total_kobo)::bigint as kobo, count(*)::int as orders from orders
       where vendor_id = $1 and payment_status = 'paid' and status <> 'cancelled' and paid_at > $2 and practice = $3 group by 1`,
      [vendorId, new Date(shop.now().getTime() - DAYS * 86_400_000), practice],
    ),
    lowStock(shop, 8),
    orders ? searchOrders(shop, { view: 'all', text: '', page: 0, size: 6 }) : { rows: [] },
  ]);
  const byDay = new Map(days.rows.map((d) => [d.day, d]));
  const today = shop.now().getTime() + 3_600_000;
  return {
    ...totals.rows[0]!,
    practice,
    published: published.rows[0]?.n ?? 0,
    low,
    recent: recent.rows,
    days: Array.from({ length: DAYS }, (_, i) => {
      const day = isoDay(new Date(today - (DAYS - 1 - i) * 86_400_000));
      return byDay.get(day) ?? { day, kobo: 0, orders: 0 };
    }),
  };
}
