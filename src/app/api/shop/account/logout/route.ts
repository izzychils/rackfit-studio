import { closeSession } from '@/server/shop/accounts';
import { dropLogin, reply, write } from '@/server/shop/http';

export const POST = write(async ({ shop }) => {
  const token = await dropLogin();
  if (token) await closeSession(shop, token);
  return reply(null, 'Signed out');
});
