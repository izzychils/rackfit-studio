import { paint, type Painting } from './paint';

// Runs beside the page, so that drawing a fabric never holds up a scroll or a tap.
const page = self as unknown as { postMessage: (message: unknown, transfer: Transferable[]) => void };

self.addEventListener('message', ({ data: name }: MessageEvent<Painting>) => {
  const pixels = paint(name);
  page.postMessage({ name, pixels }, [pixels.buffer]);
});
