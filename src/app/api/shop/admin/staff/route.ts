import { addStaffSchema } from '@/domain/shop/contract';
import { addStaff, listStaff } from '@/server/shop/admin/staff';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop }) => {
  const { account } = await requireStaff(shop, 'staff.write');
  return reply(await listStaff(shop, account.id));
});

export const POST = write(async ({ shop, request }) => {
  const { account, actor } = await requireStaff(shop, 'staff.write');
  const { email, role } = await bodyOf(request, addStaffSchema);
  await addStaff(shop, actor, email, role);
  return reply(await listStaff(shop, account.id), 'Added', 201);
});
