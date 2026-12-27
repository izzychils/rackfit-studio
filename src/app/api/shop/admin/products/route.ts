import { createProductSchema } from '@/domain/shop/contract';
import { createProduct, listProducts, readProduct } from '@/server/shop/admin/products';
import { hasShape } from '@/server/shop/admin/shapes';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop, query }) => {
  await requireStaff(shop, 'catalog.read');
  const filters = { status: query.get('status') ?? 'all', category: query.get('category') ?? 'all', text: query.get('q') ?? '' };
  return reply(await listProducts(shop, hasShape, filters));
});

export const POST = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  const input = await bodyOf(request, createProductSchema);
  await createProduct(shop, actor, input);
  return reply(await readProduct(shop, hasShape, input.id), 'Saved as a draft', 201);
});
