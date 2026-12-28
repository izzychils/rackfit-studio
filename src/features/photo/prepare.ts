import { MAX_PHOTO_EDGE, MAX_UPLOAD_BYTES, MIN_PHOTO_EDGE } from '@/domain/try-on/contract';
import { FAILURES } from '@/domain/try-on/failures';

export interface PreparedPhoto {
  blob: Blob;
  /** Object URL for showing it. Call release when finished. */
  url: string;
  width: number;
  height: number;
  /** Our own mannequin instead of a person. It is only for trying things out, and is never sent anywhere. */
  practice?: true;
  release: () => void;
}

/**
 * Redraws a chosen file at the size we need. Location and other metadata are
 * dropped before anything is sent, and phone photos fit the upload limit.
 * Throws an Error whose message can be shown as it is.
 */
export async function preparePhoto(source: Blob): Promise<PreparedPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(FAILURES.UNSUPPORTED_IMAGE.message);
  }
  try {
    if (Math.min(bitmap.width, bitmap.height) < MIN_PHOTO_EDGE) throw new Error(FAILURES.IMAGE_TOO_SMALL.message);
    const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error(FAILURES.UNSUPPORTED_IMAGE.message);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
    if (!blob) throw new Error(FAILURES.UNSUPPORTED_IMAGE.message);
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error(FAILURES.IMAGE_TOO_LARGE.message);
    const url = URL.createObjectURL(blob);
    return { blob, url, width: canvas.width, height: canvas.height, release: () => URL.revokeObjectURL(url) };
  } finally {
    bitmap.close();
  }
}
