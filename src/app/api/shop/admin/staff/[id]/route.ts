import { changeStaffSchema } from '@/domain/shop/contract';
import { changeStaff, listStaff } from '@/server/shop/admin/staff';
import { bodyOf, reply, requireStaff, write } from '@/server/shop/http';

export const PATCH = write(async ({ shop, request, params }) => {
  const { account, actor } = await requireStaff(shop, 'staff.write');
  await changeStaff(shop, actor, params['id']!, (await bodyOf(request, changeStaffSchema)).role);
  return reply(await listStaff(shop, account.id), 'Role changed');
});

export const DELETE = write(async ({ shop, params }) => {
  const { account, actor } = await requireStaff(shop, 'staff.write');
  await changeStaff(shop, actor, params['id']!, null);
  return reply(await listStaff(shop, account.id), 'Removed');
});
