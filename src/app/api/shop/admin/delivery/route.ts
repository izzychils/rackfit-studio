import { policyInputSchema } from '@/domain/shop/contract';
import { readDelivery, savePolicy } from '@/server/shop/admin/setup';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop }) => {
  await requireStaff(shop, 'settings.write');
  return reply(await readDelivery(shop));
});

export const POST = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'settings.write');
  await savePolicy(shop, actor, null, await bodyOf(request, policyInputSchema));
  return reply(await readDelivery(shop), 'Added', 201);
});
