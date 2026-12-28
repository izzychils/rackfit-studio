import type { Draughtsman, Drawing } from './draw';
import type { Order, Reply } from './painter.worker';
import type { Artwork, Picture } from './types';

interface Waiting {
  picture: Picture;
  done: (drawing: Drawing) => void;
  fail: (error: Error) => void;
}

const waiting = new Map<number, Waiting>();
/** Sent again if the worker breaks and the page has to take over. */
const artworks = new Map<string, Artwork>();
let last = 0;
let worker: Worker | null | undefined;
let own: Promise<Draughtsman> | undefined;

/** The page does the drawing itself where there is no worker. The code for it is only loaded then. */
async function drawHere(picture: Picture): Promise<Drawing> {
  own ??= import('./draw').then(
    ({ Draughtsman }) =>
      new Draughtsman(async (path) => {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`${path}: ${response.status}`);
        return response.arrayBuffer();
      }),
  );
  const draughtsman = await own;
  for (const artwork of artworks.values()) draughtsman.keep(artwork);
  return draughtsman.draw(picture);
}

function giveUp(): void {
  worker?.terminate();
  worker = null;
  for (const { picture, done, fail } of waiting.values()) drawHere(picture).then(done, fail);
  waiting.clear();
}

function hire(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  try {
    const hired = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' });
    hired.addEventListener('message', ({ data }: MessageEvent<Reply>) => {
      const order = waiting.get(data.id);
      waiting.delete(data.id);
      if ('drawing' in data) order?.done(data.drawing);
      else order?.fail(new Error(data.problem));
    });
    hired.addEventListener('error', giveUp);
    return hired;
  } catch {
    return null;
  }
}

const send = (order: Order) => worker?.postMessage(order);

/** Draws a picture without a graphics card. The pixels are ready to be put on a canvas. */
export function paintPicture(picture: Picture): Promise<Drawing> {
  if (worker === undefined) worker = hire();
  if (!worker) return drawHere(picture);
  return new Promise((done, fail) => {
    const id = ++last;
    waiting.set(id, { picture, done, fail });
    send({ id, picture });
  });
}

/** Hands over artwork for every picture from now on. The same name again replaces it. */
export function keepArtwork(artwork: Artwork): void {
  artworks.set(artwork.name, artwork);
  if (worker === undefined) worker = hire();
  send({ artwork });
}
