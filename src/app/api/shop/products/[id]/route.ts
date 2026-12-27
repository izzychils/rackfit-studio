import { read, reply } from '@/server/shop/http';
import { readShelf } from '@/server/shop/catalogue';
import { releaseExpired } from '@/server/shop/stock';

/** The size chart of one piece, and what every colour and size of it costs right now. */
export const GET = read(async ({ shop, params }) => {
  await releaseExpired(shop);
  return reply(await readShelf(shop, params['id'] ?? ''));
});
