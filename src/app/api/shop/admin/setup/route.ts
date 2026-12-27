import { setupSchema } from '@/domain/shop/contract';
import { ShopError } from '@/domain/shop/errors';
import { getContainer } from '@/server/container';
import { claimShop } from '@/server/shop/admin/staff';
import { bodyOf, limit, reply, requireAccount, write } from '@/server/shop/http';
import { sameText } from '@/server/shop/ids';

/** Turns the first person with the setup code into the owner. Works once. */
export const POST = write(async ({ shop, request }) => {
  const { code } = await bodyOf(request, setupSchema);
  await limit('setup', 5, 900);
  const account = await requireAccount(shop);
  const expected = getContainer().env.ADMIN_SETUP_CODE;
  if (!expected || account.demo || !sameText(code, expected))
    throw new ShopError('NOT_ALLOWED', { message: 'That setup code is not right.' });
  await claimShop(shop, { id: account.id, name: account.name });
  return reply(null, 'The shop is yours');
});
