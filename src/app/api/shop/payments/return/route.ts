import { ShopError } from '@/domain/shop/errors';
import { limit, read } from '@/server/shop/http';
import { settle } from '@/server/shop/settle';

/** Where the payment page sends the shopper back to. The address proves nothing, so the payment company is asked. */
export const GET = read(async ({ shop, query }) => {
  const to = (path: string) => new Response(null, { status: 303, headers: { location: path, 'cache-control': 'no-store' } });
  const reference = query.get('reference') ?? '';
  if (!/^[\w.=-]{8,100}$/.test(reference)) return to('/cart');
  try {
    await limit('return', 40, 300);
    const order = await settle(shop, reference);
    return to(order ? `/orders/${order.token}` : '/cart');
  } catch (error) {
    if (!(error instanceof ShopError)) throw error;
    // The company did not answer just now. The order page keeps asking.
    const { rows } = await shop.db.query<{ token: string }>(
      'select o.access_token as token from payments p join orders o on o.id = p.order_id where p.reference = $1',
      [reference],
    );
    return to(rows[0] ? `/orders/${rows[0].token}` : '/cart');
  }
});
