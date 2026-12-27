import { orderReply } from '@/server/shop/admin/order-reply';
import { read, requireStaff } from '@/server/shop/http';

export const GET = read(async ({ shop, params }) => orderReply(shop, await requireStaff(shop, 'orders.read'), params['id']!));
