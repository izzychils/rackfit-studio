import { closedDaySchema } from '@/domain/shop/contract';
import { closeDay, openDay, readDelivery } from '@/server/shop/admin/setup';
import { bodyOf, reply, requireStaff, write } from '@/server/shop/http';

export const POST = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'settings.write');
  const { day, note } = await bodyOf(request, closedDaySchema);
  await closeDay(shop, actor, day, note);
  return reply(await readDelivery(shop), 'Added');
});

export const DELETE = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'settings.write');
  await openDay(shop, actor, (await bodyOf(request, closedDaySchema)).day);
  return reply(await readDelivery(shop), 'Removed');
});
