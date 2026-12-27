import { scarceStock } from '@/server/shop/catalogue';
import { read, reply } from '@/server/shop/http';
import { releaseExpired } from '@/server/shop/stock';

/** How many are left of anything that is nearly gone. */
export const GET = read(async ({ shop }) => {
  await releaseExpired(shop);
  return reply({ left: await scarceStock(shop) });
});
