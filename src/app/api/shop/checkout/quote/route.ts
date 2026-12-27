import { quoteRequestSchema } from '@/domain/shop/contract';
import { bodyOf, limit, reply, visitorOf, write } from '@/server/shop/http';
import { makeQuote } from '@/server/shop/quotes';
import { releaseExpired } from '@/server/shop/stock';

export const POST = write(async ({ shop, request }) => {
  const wish = await bodyOf(request, quoteRequestSchema);
  await limit('quote', 90, 300);
  await releaseExpired(shop);
  return reply(await makeQuote(shop, (await visitorOf(shop)).holder, wish), 'Your total');
});
