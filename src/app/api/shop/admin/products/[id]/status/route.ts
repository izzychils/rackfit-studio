import { productStatusSchema } from '@/domain/shop/contract';
import { readProduct, setProductStatus } from '@/server/shop/admin/products';
import { hasShape } from '@/server/shop/admin/shapes';
import { bodyOf, reply, requireStaff, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request, params }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  await setProductStatus(shop, actor, hasShape, params['id']!, await bodyOf(request, productStatusSchema));
  return reply(await readProduct(shop, hasShape, params['id']!), 'Done');
});
