/** Longest side kept, in pixels. More than the print can show. */
const LARGEST = 2000;
const MAX_MB = 15;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Reads a picture in this browser tab. It is only sent when the design goes in
 * the cart. The result is self-contained, so it can be undone and brought back.
 * Throws an Error whose message can be shown as it is.
 */
export async function readPicture(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error('Use a PNG, a JPEG or a WebP picture.');
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`That picture is over ${MAX_MB} MB. Use a smaller one.`);
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That file could not be read as a picture.');
  });
  const scale = Math.min(1, LARGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // WebP keeps transparency at a fraction of the size of PNG.
  return canvas.toDataURL('image/webp', 0.92);
}
