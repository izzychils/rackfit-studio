import { demoRoleSchema } from '@/domain/shop/contract';
import { ShopError } from '@/domain/shop/errors';
import { openSession } from '@/server/shop/accounts';
import { demoUser } from '@/server/shop/admin/staff';
import { bodyOf, demoAllowed, limit, reply, setLogin, write } from '@/server/shop/http';

/** Looks around as made-up staff. Refused as soon as the shop has a real database. */
export const POST = write(async ({ shop, request }) => {
  const { role } = await bodyOf(request, demoRoleSchema);
  if (!demoAllowed(shop)) throw new ShopError('NOT_ALLOWED');
  await limit('demo', 60, 600);
  await setLogin(await openSession(shop, await demoUser(shop, role)));
  return reply(null, 'Welcome');
});
