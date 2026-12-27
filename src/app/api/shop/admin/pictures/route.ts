import { ShopError } from '@/domain/shop/errors';
import { limit, reply, requireStaff, write } from '@/server/shop/http';
import { MAX_PICTURE_BYTES, publicPicture, savePicture } from '@/server/shop/media';

export const POST = write(async ({ shop, request }) => {
  const { actor } = await requireStaff(shop, 'catalog.write');
  await limit('pictures', 100, 3600);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_PICTURE_BYTES * 1.2) throw new ShopError('PICTURE_TOO_LARGE');
  const file = (await request.formData().catch(() => null))?.get('picture');
  if (!(file instanceof File)) throw new ShopError('BAD_PICTURE');
  const id = await savePicture(shop, 'product', actor.id, new Uint8Array(await file.arrayBuffer()));
  return reply({ url: publicPicture(id) }, 'Uploaded', 201);
});
