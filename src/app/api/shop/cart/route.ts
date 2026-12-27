import { readCart } from '@/server/shop/carts';
import { read, reply, visitorOf } from '@/server/shop/http';
import { releaseExpired } from '@/server/shop/stock';

export const GET = read(async ({ shop }) => {
  await releaseExpired(shop);
  return reply(await readCart(shop, (await visitorOf(shop)).holder));
});
