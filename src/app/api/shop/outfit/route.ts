import { putOutfitSchema } from '@/domain/shop/contract';
import { bodyOf, read, reply, requireAccount, write } from '@/server/shop/http';
import { readOutfit, saveOutfit } from '@/server/shop/outfits';

export const GET = read(async ({ shop }) => reply(await readOutfit(shop, (await requireAccount(shop)).id)));

export const PUT = write(async ({ shop, request }) => {
  const account = await requireAccount(shop);
  return reply(await saveOutfit(shop, account.id, await bodyOf(request, putOutfitSchema)), 'Saved');
});
