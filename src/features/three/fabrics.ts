import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat } from 'three';
import type { Finish } from '@/domain/catalog/schema';

/**
 * Cloth surfaces drawn in code: a tiny repeating height field per fabric,
 * turned into a normal map. Garment UVs are in metres, so `tile` is the real
 * size of one repeat and the weave stays true to scale on every size.
 */

export type Surface = Finish | 'rib' | 'webbing' | 'smooth';

interface SurfaceSpec {
  /** Edge of one repeat, in metres. */
  tile: number;
  strength: number;
  roughness: number;
  sheen: number;
  height: (u: number, v: number, noise: (x: number, y: number) => number) => number;
}

const TAU = Math.PI * 2;
const wave = (x: number) => 0.5 + 0.5 * Math.sin(x * TAU);

const twill = (lines: number) => (u: number, v: number, noise: (x: number, y: number) => number) =>
  wave((u + v) * lines) * 0.8 + wave(v * lines * 2) * 0.15 + noise(u * 64, v * 64) * 0.3;

const SPECS: Record<Surface, SurfaceSpec> = {
  nylon: {
    tile: 0.03,
    strength: 0.45,
    roughness: 0.46,
    sheen: 0.25,
    height: (u, v, n) => wave((u + v) * 24) * 0.5 + n(u * 16, v * 16) * 0.5,
  },
  ripstop: {
    tile: 0.024,
    strength: 0.7,
    roughness: 0.58,
    sheen: 0.1,
    height: (u, v, n) => {
      const line = (x: number) => Math.max(0, 1 - Math.abs(((x * 4) % 1) - 0.5) * 14);
      return Math.max(line(u), line(v)) * 0.9 + wave(u * 48) * wave(v * 48) * 0.4 + n(u * 32, v * 32) * 0.2;
    },
  },
  canvas: {
    tile: 0.03,
    strength: 0.9,
    roughness: 0.92,
    sheen: 0,
    height: (u, v, n) =>
      Math.max(wave(u * 24) * wave(v * 12), wave(u * 12 + 0.5) * wave(v * 24 + 0.25)) + n(u * 48, v * 48) * 0.35,
  },
  twill: { tile: 0.035, strength: 0.8, roughness: 0.88, sheen: 0.05, height: twill(22) },
  denim: { tile: 0.03, strength: 1.05, roughness: 0.9, sheen: 0, height: twill(16) },
  jersey: {
    tile: 0.03,
    strength: 0.6,
    roughness: 0.94,
    sheen: 0.15,
    height: (u, v, n) => wave(u * 26 + 0.18 * Math.sin(v * 26 * TAU)) * 0.8 + n(u * 48, v * 48) * 0.35,
  },
  fleece: {
    tile: 0.06,
    strength: 0.85,
    roughness: 1,
    sheen: 0.45,
    height: (u, v, n) => n(u * 18, v * 18) * 0.7 + n(u * 52, v * 52) * 0.6,
  },
  suede: {
    tile: 0.05,
    strength: 0.5,
    roughness: 1,
    sheen: 0.5,
    height: (u, v, n) => n(u * 40, v * 40) * 0.7 + n(u * 90, v * 90) * 0.4,
  },
  knit: {
    tile: 0.03,
    strength: 2.2,
    roughness: 1,
    sheen: 0.4,
    height: (u, v, n) => wave(u * 6) ** 0.7 * 1.2 + wave(v * 12 + wave(u * 6) * 0.6) * 0.35 + n(u * 40, v * 40) * 0.25,
  },
  rib: {
    tile: 0.024,
    strength: 1.9,
    roughness: 0.95,
    sheen: 0.2,
    height: (u, _v, n) => wave(u * 7) ** 0.6 + n(u * 40, _v * 40) * 0.2,
  },
  webbing: {
    tile: 0.016,
    strength: 1,
    roughness: 0.8,
    sheen: 0,
    height: (u, v) => wave(v * 10 + Math.abs(((u * 2) % 1) - 0.5) * 2),
  },
  smooth: { tile: 0.1, strength: 0.12, roughness: 0.55, sheen: 0, height: (u, v, n) => n(u * 30, v * 30) },
};

const SIZE = 256;

/** Value noise that repeats every `period` lattice cells, so tiles join up. */
function tilingNoise(seed: number) {
  const hash = (x: number, y: number) => {
    const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return h - Math.floor(h);
  };
  return (period: number) => (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const s = (t: number) => t * t * (3 - 2 * t);
    const at = (dx: number, dy: number) =>
      hash((((xi + dx) % period) + period) % period, (((yi + dy) % period) + period) % period);
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * s(fx);
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * s(fx);
    return top + (bottom - top) * s(fy);
  };
}

function makeNormalMap(spec: SurfaceSpec, seed: number): DataTexture {
  const noiseFor = tilingNoise(seed);
  const cache = new Map<number, (x: number, y: number) => number>();
  // Callers scale u by a whole number, which is also the period they need.
  const heights = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const noise = (nx: number, ny: number) => {
        const period = Math.round(u > 0.001 ? nx / u : ny / Math.max(v, 0.001)) || 1;
        let f = cache.get(period);
        if (!f) cache.set(period, (f = noiseFor(period)));
        return f(nx, ny);
      };
      heights[y * SIZE + x] = spec.height(u, v, noise);
    }
  const data = new Uint8Array(SIZE * SIZE * 4);
  const at = (x: number, y: number) => heights[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)]!;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * spec.strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * spec.strength;
      const l = Math.hypot(dx, dy, 1);
      data.set([(-dx / l) * 127 + 128, (-dy / l) * 127 + 128, (1 / l) * 127 + 128, 255], (y * SIZE + x) * 4);
    }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = NoColorSpace;
  texture.repeat.set(1 / spec.tile, 1 / spec.tile);
  texture.needsUpdate = true;
  return texture;
}

const made = new Map<Surface, { normalMap: DataTexture; roughness: number; sheen: number }>();

/** Built on first use and shared by every garment with the same cloth. */
export function surface(kind: Surface) {
  let s = made.get(kind);
  if (!s) {
    const spec = SPECS[kind];
    s = { normalMap: makeNormalMap(spec, made.size + 1), roughness: spec.roughness, sheen: spec.sheen };
    made.set(kind, s);
  }
  return s;
}
