import { leaveSchema, profileSchema } from '@/domain/shop/contract';
import { saveProfile } from '@/server/shop/accounts';
import { bodyOf, dropLogin, limit, read, readAccount, reply, requireAccount, write } from '@/server/shop/http';
import { removeAccount } from '@/server/shop/retention';

export const GET = read(async ({ shop }) =>
  reply({ account: await readAccount(shop), temporary: shop.db.keeps === 'temporary' }),
);

export const PATCH = write(async ({ shop, request }) => {
  const account = await requireAccount(shop);
  await saveProfile(shop, account.id, await bodyOf(request, profileSchema));
  return reply(await requireAccount(shop), 'Saved');
});

export const DELETE = write(async ({ shop, request }) => {
  const account = await requireAccount(shop);
  const { password } = await bodyOf(request, leaveSchema);
  await limit('login', 12, 300);
  await removeAccount(shop, account.id, password);
  await dropLogin();
  return reply(null, 'Your account is deleted');
});
