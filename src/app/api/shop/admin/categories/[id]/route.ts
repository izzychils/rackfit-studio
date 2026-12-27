import { categoryInputSchema } from '@/domain/shop/contract';
import { listCategories, saveCategory } from '@/server/shop/admin/setup';
import { bodyOf, reply, requireStaff, write } from '@/server/shop/http';

export const PATCH = write(async ({ shop, request, params }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  await saveCategory(shop, actor, params['id']!, await bodyOf(request, categoryInputSchema));
  return reply(await listCategories(shop), 'Saved');
});
