import sharp from 'sharp';
import { ShopError } from '../../domain/shop/errors.ts';
import { newId } from './ids.ts';
import type { Shop } from './shop.ts';

export const MAX_PICTURE_BYTES = 4 * 1024 * 1024;
/** More pixels than this is a trap for the decoder, not a picture. */
const MAX_PIXELS = 40_000_000;
const TYPES = new Set(['jpeg', 'png', 'webp']);

type Kind = 'product' | 'artwork' | 'preview';
const LONGEST: Record<Kind, number> = { product: 1200, artwork: 2400, preview: 700 };

/**
 * Keeps a picture somebody sent. It is decoded and drawn again from its pixels,
 * so nothing hidden in the file survives: no script, no location, no extras.
 */
export async function savePicture(shop: Shop, kind: Kind, owner: string, bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength > MAX_PICTURE_BYTES) throw new ShopError('PICTURE_TOO_LARGE');
  const read = async () => {
    const picture = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'error' });
    const { format } = await picture.metadata();
    if (!format || !TYPES.has(format)) throw new Error(`not accepted: ${format}`);
    const size = LONGEST[kind];
    const resized = picture.rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true });
    // Artwork is printed, so it is never squeezed. Everything else is only looked at.
    return kind === 'artwork'
      ? resized.png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true })
      : resized.webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  };
  const made = await read().catch((cause: unknown) => {
    throw new ShopError('BAD_PICTURE', { cause });
  });
  const id = newId('pic');
  await shop.db.query(
    'insert into media (id, vendor_id, kind, owner, type, bytes, width, height) values ($1, $2, $3, $4, $5, $6, $7, $8)',
    [id, shop.vendorId, kind, owner, `image/${made.info.format}`, made.data, made.info.width, made.info.height],
  );
  return id;
}

export async function readPicture(shop: Shop, id: string): Promise<{ kind: Kind; type: string; bytes: Uint8Array } | null> {
  const { rows } = await shop.db.query<{ kind: Kind; type: string; bytes: Uint8Array }>(
    'select kind, type, bytes from media where id = $1',
    [id],
  );
  return rows[0] ?? null;
}

/** Product pictures are for everyone. The rest needs a signed link. */
export const publicPicture = (id: string): string => `/api/shop/media/${id}`;
