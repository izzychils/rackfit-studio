import { discountInputSchema } from '@/domain/shop/contract';
import { listDiscounts, saveDiscount } from '@/server/shop/admin/setup';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop }) => {
  await requireStaff(shop, 'settings.write');
  return reply(await listDiscounts(shop));
});

/** Saving a code that exists changes it. */
export const POST = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'settings.write');
  await saveDiscount(shop, actor, await bodyOf(request, discountInputSchema));
  return reply(await listDiscounts(shop), 'Saved');
});
