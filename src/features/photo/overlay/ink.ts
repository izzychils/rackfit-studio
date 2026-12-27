import { useEffect, useState } from 'react';
import type { Ink } from './place';

const LOOK = 120;
const read = new Map<string, Promise<Ink>>();

async function measure(src: string): Promise<Ink> {
  const picture = new Image();
  picture.src = src;
  await picture.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LOOK;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0, LOOK, LOOK);
  const { data } = context.getImageData(0, 0, LOOK, LOOK);
  let [left, top, right, bottom] = [LOOK, LOOK, 0, 0];
  for (let y = 0; y < LOOK; y++)
    for (let x = 0; x < LOOK; x++) {
      if (data[(y * LOOK + x) * 4 + 3]! < 40) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  const aspect = picture.naturalWidth / picture.naturalHeight;
  if (right <= left) return { x: 0, y: 0, width: 1, height: 1, aspect };
  return { x: left / LOOK, y: top / LOOK, width: (right - left) / LOOK, height: (bottom - top) / LOOK, aspect };
}

/** Where the garment is inside its picture. Pictures have different empty edges. */
export function useInk(srcs: readonly string[]): ReadonlyMap<string, Ink> {
  const [inks, setInks] = useState<ReadonlyMap<string, Ink>>(new Map());
  const key = srcs.join(' ');
  useEffect(() => {
    let left = false;
    for (const src of key.split(' ').filter(Boolean)) {
      const found = read.get(src) ?? measure(src);
      read.set(src, found);
      found.then(
        (ink) => !left && setInks((before) => new Map(before).set(src, ink)),
        () => read.delete(src),
      );
    }
    return () => {
      left = true;
    };
  }, [key]);
  return inks;
}
