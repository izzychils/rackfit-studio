import { settingsSchema } from '@/domain/shop/contract';
import { readSettings, saveSettings } from '@/server/shop/admin/setup';
import { bodyOf, read, reply, requireStaff, write } from '@/server/shop/http';

export const GET = read(async ({ shop }) => {
  await requireStaff(shop, 'settings.write');
  return reply(await readSettings(shop));
});

export const PATCH = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'settings.write');
  await saveSettings(shop, actor, await bodyOf(request, settingsSchema));
  return reply(await readSettings(shop), 'Saved');
});
