import { loginSchema } from '@/domain/shop/contract';
import { logIn } from '@/server/shop/accounts';
import { bodyOf, limit, reply, write } from '@/server/shop/http';
import { signIn } from '@/server/shop/sign-in';

export const POST = write(async ({ shop, request }) => {
  const input = await bodyOf(request, loginSchema);
  await limit('login', 12, 300);
  return reply(await signIn(shop, await logIn(shop, input)), 'Welcome back');
});
