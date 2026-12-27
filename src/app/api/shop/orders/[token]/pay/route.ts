import { retryPayment } from '@/server/shop/checkout';
import { limit, originOf, reply, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request, params }) => {
  await limit('pay', 20, 600);
  return reply(await retryPayment(shop, params['token']!, originOf(request)), 'Payment opened');
});
