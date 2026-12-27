import { z } from 'zod';
import { ShopError } from '@/domain/shop/errors';
import { bodyOf, reply, write } from '@/server/shop/http';
import { settle } from '@/server/shop/settle';

const schema = z.object({ reference: z.string().max(100), outcome: z.enum(['pay', 'decline']) });

/** The two buttons on the practice page. Does nothing once a real payment company is connected. */
export const POST = write(async ({ shop, request }) => {
  const { reference, outcome } = await bodyOf(request, schema);
  if (shop.payments?.mode !== 'practice') throw new ShopError('NOT_FOUND');
  await shop.db.query(`update payments set outcome = $2 where reference = $1 and provider = 'practice' and status = 'started'`, [
    reference,
    outcome,
  ]);
  const order = await settle(shop, reference);
  if (!order) throw new ShopError('NOT_FOUND');
  return reply({ order: order.token });
});
