import { addLinesSchema } from '@/domain/shop/contract';
import { addLines } from '@/server/shop/carts';
import { bodyOf, limit, reply, visitorOf, write } from '@/server/shop/http';
import { releaseExpired } from '@/server/shop/stock';

export const POST = write(async ({ shop, request }) => {
  const input = await bodyOf(request, addLinesSchema);
  await limit('cart', 120, 300);
  await releaseExpired(shop);
  const { holder, owner } = await visitorOf(shop, { start: true });
  return reply(await addLines(shop, holder, owner, input), 'Added');
});
