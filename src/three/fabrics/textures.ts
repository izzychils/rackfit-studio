import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat } from 'three';
import { noiseBank } from './noise';
import { WEAVES, type Surface, type Weave } from './weaves';

/**
 * Cloth surfaces drawn in code. Each is a small repeating height field: its
 * slope becomes the normal map, and its height goes in the alpha channel so
 * the shader can darken the gaps between threads.
 */

const SIZE = 256;

/** Packs a height field into normal (RGB) and height (A). */
function pack(height: (u: number, v: number) => number, relief: number, tile: number): DataTexture {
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
      const level = ((at(x, y) - low) / (high - low || 1)) * 255;
      data.set([(-dx / l) * 127 + 128, (-dy / l) * 127 + 128, (1 / l) * 127 + 128, level], (y * SIZE + x) * 4);
    }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = NoColorSpace;
  texture.repeat.set(1 / tile, 1 / tile);
  texture.needsUpdate = true;
  return texture;
}

export interface SurfaceLook extends Weave {
  kind: Surface;
  map: DataTexture;
}

const looks = new Map<Surface, SurfaceLook>();

/** Built on first use and shared by every garment with the same cloth. */
export function surfaceLook(kind: Surface): SurfaceLook {
  let look = looks.get(kind);
  if (!look) {
    const weave = WEAVES[kind];
    const noise = noiseBank(looks.size + 1);
    look = { ...weave, kind, map: pack((u, v) => weave.height(u, v, noise), weave.relief, weave.tile) };
    looks.set(kind, look);
  }
  return look;
}

let crumple: DataTexture | undefined;

/** Fine creases shared by every cloth, at a larger scale than any weave. */
export function crumpleMap(): DataTexture {
  if (crumple) return crumple;
  const noise = noiseBank(91);
  crumple = pack(
    (u, v) => {
      // Broad soft swells with a little fine grain, never sharp lines: a crease
      // sharp enough to see is one the simulation should have made.
      return noise(u, v, 4) * 1.1 + noise(u, v, 8) * 0.5 + noise(u, v, 17) * 0.16;
    },
    3.4,
    1,
  );
  return crumple;
}
