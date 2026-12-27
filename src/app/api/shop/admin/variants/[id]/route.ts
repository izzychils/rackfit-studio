import { updateVariantSchema } from '@/domain/shop/contract';
import { updateVariant } from '@/server/shop/admin/variants';
import { bodyOf, reply, requireStaff, write } from '@/server/shop/http';

export const PATCH = write(async ({ shop, request, params }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  await updateVariant(shop, actor, params['id']!, await bodyOf(request, updateVariantSchema));
  return reply(null, 'Saved');
});
