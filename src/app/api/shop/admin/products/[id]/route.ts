import { updateProductSchema } from '@/domain/shop/contract';
import { readProduct, updateProduct } from '@/server/shop/admin/products';
import { hasShape } from '@/server/shop/admin/shapes';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop, params }) => {
  await requireStaff(shop, 'catalog.read');
  return reply(await readProduct(shop, hasShape, params['id']!));
});

export const PATCH = write(async ({ shop, request, params }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  await updateProduct(shop, actor, params['id']!, await bodyOf(request, updateProductSchema));
  return reply(await readProduct(shop, hasShape, params['id']!), 'Saved');
});
