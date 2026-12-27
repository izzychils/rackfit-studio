import { readAudit } from '@/server/shop/admin/staff';
import { pageOfQuery, read, reply, requireStaff } from '@/server/shop/http';

export const GET = read(async ({ shop, query }) => {
  await requireStaff(shop, 'audit.read');
  return reply(await readAudit(shop, pageOfQuery(query)));
});
