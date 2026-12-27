import { fulfilmentSchema } from '@/domain/shop/contract';
import { moveOrder } from '@/server/shop/admin/fulfil';
import { orderReply } from '@/server/shop/admin/order-reply';
import { bodyOf, requireStaff, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request, params }) => {
  const staff = await requireStaff(shop, 'orders.fulfil');
  await moveOrder(shop, staff.actor, params['id']!, await bodyOf(request, fulfilmentSchema));
  return orderReply(shop, staff, params['id']!, 'Order updated');
});
