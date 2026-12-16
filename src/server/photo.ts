import sharp from 'sharp';
import { MAX_PHOTO_EDGE, MAX_UPLOAD_BYTES, MIN_PHOTO_EDGE } from '../domain/try-on/contract.ts';
import { TryOnError } from '../domain/try-on/failures.ts';

/** Refuses anything that would decompress to more than this. */
const MAX_PIXELS = 50_000_000;

/**
 * Turns untrusted bytes into a photo that is safe to forward. The file is
 * decoded and drawn again, so EXIF (including location), embedded thumbnails
 * and anything hidden after the image data are all left behind.
 */
export async function sanitizePhoto(bytes: Uint8Array): Promise<Buffer> {
  if (bytes.byteLength === 0) throw new TryOnError('UNSUPPORTED_IMAGE');
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new TryOnError('IMAGE_TOO_LARGE');

  let output: Buffer;
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'error', pages: 1 });
    const { format, width, height } = await image.metadata();
    // Trust the decoder, not the filename or the declared type.
    if (format !== 'jpeg' && format !== 'png') throw new TryOnError('UNSUPPORTED_IMAGE');
    if (Math.min(width, height) < MIN_PHOTO_EDGE) throw new TryOnError('IMAGE_TOO_SMALL');
    output = await image
      .rotate()
      .resize({ width: MAX_PHOTO_EDGE, height: MAX_PHOTO_EDGE, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 88 })
      .toBuffer();
  } catch (error) {
    if (error instanceof TryOnError) throw error;
    throw new TryOnError('UNSUPPORTED_IMAGE', { cause: error });
  }
  if (output.byteLength > MAX_UPLOAD_BYTES) throw new TryOnError('IMAGE_TOO_LARGE');
  return output;
}
