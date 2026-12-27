import { etaSchema } from '@/domain/shop/contract';
import { changeEta } from '@/server/shop/admin/fulfil';
import { orderReply } from '@/server/shop/admin/order-reply';
import { bodyOf, requireStaff, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request, params }) => {
  const staff = await requireStaff(shop, 'orders.fulfil');
  await changeEta(shop, staff.actor, params['id']!, await bodyOf(request, etaSchema));
  return orderReply(shop, staff, params['id']!, 'Date changed');
});
