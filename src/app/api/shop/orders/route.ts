import { read, reply, requireAccount } from '@/server/shop/http';
import { ordersOf } from '@/server/shop/orders';

export const GET = read(async ({ shop }) => reply(await ordersOf(shop, (await requireAccount(shop)).id)));
