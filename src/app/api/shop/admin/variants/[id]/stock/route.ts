import { adjustStockSchema } from '@/domain/shop/contract';
import { adjustStock, stockHistory } from '@/server/shop/admin/variants';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop, params }) => {
  await requireStaff(shop, 'catalog.read');
  return reply(await stockHistory(shop, params['id']!));
});

export const POST = write(async ({ shop, request, params }) => {
  const { actor } = await requireStaff(shop, 'stock.write');
  await adjustStock(shop, actor, params['id']!, await bodyOf(request, adjustStockSchema));
  return reply(null, 'Stock updated');
});
