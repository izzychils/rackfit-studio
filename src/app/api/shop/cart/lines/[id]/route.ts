import { changeLineSchema } from '@/domain/shop/contract';
import { changeLine } from '@/server/shop/carts';
import { bodyOf, reply, visitorOf, write } from '@/server/shop/http';

export const PATCH = write(async ({ shop, request, params }) => {
  const { quantity } = await bodyOf(request, changeLineSchema);
  return reply(await changeLine(shop, (await visitorOf(shop)).holder, params['id']!, quantity), 'Changed');
});

export const DELETE = write(async ({ shop, params }) =>
  reply(await changeLine(shop, (await visitorOf(shop)).holder, params['id']!, 0), 'Removed'),
);
