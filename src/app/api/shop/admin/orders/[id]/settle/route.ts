import { settleSchema } from '@/domain/shop/contract';
import { settleByHand } from '@/server/shop/admin/fulfil';
import { orderReply } from '@/server/shop/admin/order-reply';
import { bodyOf, requireStaff, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request, params }) => {
  const staff = await requireStaff(shop, 'orders.settle');
  await settleByHand(shop, staff.actor, params['id']!, await bodyOf(request, settleSchema));
  return orderReply(shop, staff, params['id']!, 'Decided');
});
