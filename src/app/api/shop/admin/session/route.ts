import { apiOrigin } from '@/config/api-origin';
import { getContainer } from '@/server/container';
import { hasOwner } from '@/server/shop/admin/staff';
import { demoAllowed, read, readAccount, reply } from '@/server/shop/http';

/** Who is at the dashboard, and which ways in there are. */
export const GET = read(async ({ shop }) => {
  const account = await readAccount(shop);
  const demo = demoAllowed(shop);
  return reply({
    account: account && { name: account.name, email: account.email, demo: account.demo },
    role: account && (!account.demo || demo) ? account.role : null,
    demo,
    setup: getContainer().env.ADMIN_SETUP_CODE !== undefined && !(await hasOwner(shop)),
    temporary: shop.db.keeps === 'temporary',
    service: apiOrigin() !== null,
  });
});
