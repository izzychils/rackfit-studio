/** The API's rules for garment pictures, checked before ten megabytes are sent. */
export const GARMENT_TYPES = 'image/png,image/jpeg,image/webp';
const MOST_BYTES = 10 * 1024 * 1024;
const LEAST_PIXELS = 320;

/** Says what is wrong with a picture, or null when it can be sent. */
export async function garmentProblem(file: File): Promise<string | null> {
  if (!GARMENT_TYPES.split(',').includes(file.type)) return 'Use a PNG, JPEG or WebP picture.';
  if (file.size > MOST_BYTES) return 'That picture is over 10 MB. Save a smaller one.';
  try {
    const { width, height } = await createImageBitmap(file);
    if (Math.min(width, height) < LEAST_PIXELS)
      return `That picture is ${width} × ${height}. Each side needs at least 320 pixels.`;
    return null;
  } catch {
    return 'That file could not be opened as a picture.';
  }
}
