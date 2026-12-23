import { paint, type Painting } from './paint';

type Pixels = Uint8Array<ArrayBuffer>;

const waiting = new Map<Painting, (pixels: Pixels) => void>();
let worker: Worker | null | undefined;

/** Where there is no worker, or it broke, the page does the drawing itself. */
function giveUp() {
  worker?.terminate();
  worker = null;
  for (const [name, done] of waiting) done(paint(name));
  waiting.clear();
}

function hire(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  try {
    const hired = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' });
    hired.addEventListener('message', ({ data }: MessageEvent<{ name: Painting; pixels: Pixels }>) => {
      waiting.get(data.name)?.(data.pixels);
      waiting.delete(data.name);
    });
    hired.addEventListener('error', giveUp);
    return hired;
  } catch {
    return null;
  }
}

/** Draws a surface beside the page. */
export function paintAside(name: Painting): Promise<Pixels> {
  if (worker === undefined) worker = hire();
  if (!worker) return Promise.resolve(paint(name));
  const hired = worker;
  return new Promise((done) => {
    waiting.set(name, done);
    hired.postMessage(name);
  });
}
