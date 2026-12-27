import { ShopError } from '@/domain/shop/errors';
import { read } from '@/server/shop/http';
import { readPicture } from '@/server/shop/media';

/** Product pictures are for everyone. Artwork and previews need a signed link that runs out. */
export const GET = read(async ({ shop, params, query }) => {
  const id = params['id']!;
  const picture = await readPicture(shop, id);
  const open = picture?.kind === 'product';
  if (!picture || (!open && !shop.links.accepts(id, query.get('until'), query.get('key'), shop.now())))
    throw new ShopError('NOT_FOUND');
  return new Response(new Uint8Array(picture.bytes), {
    headers: {
      'content-type': picture.type,
      'cache-control': open ? 'public, max-age=31536000, immutable' : 'private, max-age=3600',
      'content-disposition': 'inline',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
});
