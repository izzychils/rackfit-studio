/** Longest side kept, in pixels. More than the print can show. */
const LARGEST = 1400;

/**
 * Reads a picture in this browser tab. It is never uploaded. The result is
 * self-contained, so the design can be saved, undone and brought back.
 */
export async function readPicture(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LARGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // WebP keeps transparency at a fraction of the size of PNG.
  return canvas.toDataURL('image/webp', 0.92);
}
