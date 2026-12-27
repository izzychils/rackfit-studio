import { ShopError } from '@/domain/shop/errors';
import { limit, read, reply } from '@/server/shop/http';
import { readOrder } from '@/server/shop/orders';
import { settle } from '@/server/shop/settle';
import { releaseExpired } from '@/server/shop/stock';

/** One order, for whoever holds its private address. Asks about an open payment on the way. */
export const GET = read(async ({ shop, params }) => {
  await limit('order', 200, 300);
  const token = params['token']!;
  const { rows } = await shop.db.query<{ reference: string }>(
    `select p.reference from payments p join orders o on o.id = p.order_id
     where o.access_token = $1 and p.status = 'started' and o.payment_status = 'pending' order by p.created_at desc limit 1`,
    [token],
  );
  if (rows[0]) await settle(shop, rows[0].reference).catch(() => undefined);
  await releaseExpired(shop);
  const order = await readOrder(shop, { token }, false);
  if (!order) throw new ShopError('NOT_FOUND', { message: 'We could not find that order.' });
  return reply(order);
});
