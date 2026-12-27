import { paySchema } from '@/domain/shop/contract';
import { placeOrder } from '@/server/shop/checkout';
import { bodyOf, limit, originOf, reply, visitorOf, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request }) => {
  const input = await bodyOf(request, paySchema);
  await limit('pay', 20, 600);
  return reply(await placeOrder(shop, (await visitorOf(shop)).holder, input, originOf(request)), 'Order placed', 201);
});
