import { can } from '@/domain/shop/roles';
import { readOverview } from '@/server/shop/admin/overview';
import { read, reply, requireAccount, requireStaff } from '@/server/shop/http';
import { maskSummary } from '@/server/shop/privacy';
import { releaseExpired } from '@/server/shop/stock';

export const GET = read(async ({ shop }) => {
  const { role } = await requireAccount(shop);
  // Every role sees this page. Money and buyers only show to those who may read orders.
  const orders = role !== null && can(role, 'orders.read');
  const { account } = await requireStaff(shop, orders ? 'orders.read' : 'catalog.read');
  await releaseExpired(shop);
  const overview = await readOverview(shop, { orders });
  if (!orders) return reply({ ...overview, salesKobo: 0, paidOrders: 0, practiceOrders: 0, toPrepare: 0, toCheck: 0, days: [] });
  return reply({ ...overview, recent: account.demo ? overview.recent.map(maskSummary) : overview.recent });
});
