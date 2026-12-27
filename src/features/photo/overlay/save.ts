import type { PreparedPhoto } from '../prepare';
import type { Box } from './place';

export interface Layer {
  src: string;
  /** Where the whole picture goes, in photo widths. */
  picture: Box;
  /** What it turns around, in photo widths. */
  middle: { x: number; y: number };
  angle: number;
}

const load = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

/** Draws the photo with the clothes on it, says what it is on the picture itself, and saves it. */
export async function savePicture(photo: PreparedPhoto, layers: readonly Layer[]): Promise<void> {
  const canvas = document.createElement('canvas');
  const { width, height } = photo;
  Object.assign(canvas, { width, height });
  const c = canvas.getContext('2d')!;
  c.drawImage(await load(photo.url), 0, 0, width, height);
  for (const { src, picture, middle, angle } of layers) {
    c.save();
    c.translate(middle.x * width, middle.y * width);
    c.rotate((angle * Math.PI) / 180);
    c.translate(-middle.x * width, -middle.y * width);
    c.drawImage(await load(src), picture.x * width, picture.y * width, picture.width * width, picture.height * width);
    c.restore();
  }
  const text = Math.max(14, Math.round(width / 34));
  c.fillStyle = 'rgb(20 15 26 / 0.74)';
  c.fillRect(0, height - text * 2.2, width, text * 2.2);
  c.fillStyle = '#fff';
  c.font = `600 ${text}px sans-serif`;
  c.textBaseline = 'middle';
  c.fillText('RackFit approximate preview. Not a fit check.', text, height - text * 1.1);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: 'rackfit-preview.jpg' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
