import { policyInputSchema } from '@/domain/shop/contract';
import { readDelivery, savePolicy } from '@/server/shop/admin/setup';
import { bodyOf, reply, requireStaff, write } from '@/server/shop/http';

export const PATCH = write(async ({ shop, request, params }) => {
  const { actor } = await requireStaff(shop, 'settings.write');
  await savePolicy(shop, actor, params['id']!, await bodyOf(request, policyInputSchema));
  return reply(await readDelivery(shop), 'Saved');
});
