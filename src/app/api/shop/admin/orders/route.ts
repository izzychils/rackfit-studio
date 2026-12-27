import { pageOfQuery, read, reply, requireStaff } from '@/server/shop/http';
import { searchOrders } from '@/server/shop/orders';
import { maskSummary } from '@/server/shop/privacy';
import { releaseExpired } from '@/server/shop/stock';

export const GET = read(async ({ shop, query }) => {
  const { account } = await requireStaff(shop, 'orders.read');
  await releaseExpired(shop);
  const found = await searchOrders(shop, { view: query.get('view') ?? 'all', text: query.get('q') ?? '', ...pageOfQuery(query) });
  return reply(account.demo ? { ...found, rows: found.rows.map(maskSummary) } : found);
});
