import { categoryInputSchema } from '@/domain/shop/contract';
import { listCategories, saveCategory } from '@/server/shop/admin/setup';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop }) => {
  await requireStaff(shop, 'catalog.read');
  return reply(await listCategories(shop));
});

export const POST = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  await saveCategory(shop, actor, null, await bodyOf(request, categoryInputSchema));
  return reply(await listCategories(shop), 'Added', 201);
});
