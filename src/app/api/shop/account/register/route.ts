import { registerSchema } from '@/domain/shop/contract';
import { register } from '@/server/shop/accounts';
import { bodyOf, limit, reply, write } from '@/server/shop/http';
import { signIn } from '@/server/shop/sign-in';

export const POST = write(async ({ shop, request }) => {
  const input = await bodyOf(request, registerSchema);
  await limit('register', 10, 3600);
  return reply(await signIn(shop, await register(shop, input)), 'Welcome', 201);
});
