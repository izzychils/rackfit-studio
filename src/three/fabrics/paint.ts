import { noiseBank } from './noise.ts';
import { WEAVES, type Surface } from './weaves.ts';

/**
 * Cloth surfaces drawn in code. Each is a small repeating height field: its
 * slope becomes the normal map, and its height goes in the alpha channel so
 * the shader can darken the gaps between threads.
 */

export const SIZE = 256;

/** One surface, or the fine creases that every cloth shares. */
export type Painting = Surface | 'crumple';

/** Packs a height field into normal (RGB) and height (A). */
function pack(height: (u: number, v: number) => number, relief: number): Uint8Array<ArrayBuffer> {
  const heights = new Float32Array(SIZE * SIZE);
  let low = Infinity;
  let high = -Infinity;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const h = height(x / SIZE, y / SIZE);
      heights[y * SIZE + x] = h;
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
  const at = (x: number, y: number) => heights[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)]!;
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * relief;
      const dy = (at(x, y + 1) - at(x, y - 1)) * relief;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * SIZE + x) * 4;
      data[i] = (-dx / l) * 127 + 128;
      data[i + 1] = (-dy / l) * 127 + 128;
      data[i + 2] = (1 / l) * 127 + 128;
      data[i + 3] = ((at(x, y) - low) / (high - low || 1)) * 255;
    }
  return data;
}

/** The pixels of a surface. The same name always gives the same pixels. */
export function paint(name: Painting): Uint8Array<ArrayBuffer> {
  if (name === 'crumple') {
    const noise = noiseBank(91);
    // Broad soft swells with a little fine grain, never sharp lines: a crease
    // sharp enough to see is one the simulation should have made.
    return pack((u, v) => noise(u, v, 4) * 1.1 + noise(u, v, 8) * 0.5 + noise(u, v, 17) * 0.16, 3.4);
  }
  const weave = WEAVES[name];
  const noise = noiseBank(Object.keys(WEAVES).indexOf(name) + 1);
  return pack((u, v) => weave.height(u, v, noise), weave.relief);
}
