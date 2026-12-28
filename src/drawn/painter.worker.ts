import { Draughtsman, type Drawing } from './draw';
import type { Artwork, Picture } from './types';

// Runs beside the page, so that drawing a figure never holds up a scroll or a tap.
const page = self as unknown as { postMessage: (message: unknown, transfer?: Transferable[]) => void };

export type Order = { artwork: Artwork } | { id: number; picture: Picture };
export type Reply = { id: number; drawing: Drawing } | { id: number; problem: string };

const draughtsman = new Draughtsman(async (path) => {
  const response = await fetch(new URL(path, self.location.origin));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.arrayBuffer();
});

self.addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if ('artwork' in data) return draughtsman.keep(data.artwork);
  const { id, picture } = data;
  draughtsman.draw(picture).then(
    (drawing) => page.postMessage({ id, drawing }, [drawing.pixels.buffer]),
    (error: unknown) => page.postMessage({ id, problem: String(error) }),
  );
});
