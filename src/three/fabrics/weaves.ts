import type { Finish } from '@/domain/catalog/schema';

/** Every surface the renderer can draw: the catalogue's finishes, plus trims. */
export type Surface = Finish | 'rib' | 'webbing' | 'zip' | 'smooth' | 'foam';

type Frequency = (u: number, v: number, frequency: number) => number;

export interface Weave {
  /** Edge of one repeat, in metres. Garment UVs are in metres too. */
  tile: number;
  /** Depth of the weave in the light. */
  relief: number;
  roughness: number;
  /** Soft glow at grazing angles, from fibres standing off the surface. */
  sheen: number;
  /** A thin glossy film, for hard surfaces. It costs too much to put on cloth. */
  coat?: number;
  /** How strongly the weave tints the colour, 0 to 1. */
  tint: number;
  /** Small creases the simulation is too coarse to show. */
  crumple: number;
  height: (u: number, v: number, noise: Frequency) => number;
}

const TAU = Math.PI * 2;
const wave = (x: number) => 0.5 + 0.5 * Math.sin(x * TAU);

const twill =
  (lines: number) =>
  (u: number, v: number, noise: Frequency): number =>
    wave((u + v) * lines) * 0.8 + wave(v * lines * 2) * 0.15 + noise(u, v, 64) * 0.3;

/** Two sets of threads passing over and under each other. */
const plain =
  (threads: number, slub: number) =>
  (u: number, v: number, noise: Frequency): number => {
    const over = Math.round(u * threads) + Math.round(v * threads);
    const thread = over % 2 === 0 ? Math.abs(Math.cos(u * threads * Math.PI)) : Math.abs(Math.cos(v * threads * Math.PI));
    return thread * (0.7 + slub * noise(u, v, 8)) + noise(u, v, 48) * 0.25;
  };

export const WEAVES: Record<Surface, Weave> = {
  nylon: {
    tile: 0.03,
    relief: 0.4,
    roughness: 0.4,
    sheen: 0.12,
    tint: 0.05,
    crumple: 0.5,
    height: (u, v, n) => wave((u + v) * 24) * 0.5 + n(u, v, 16) * 0.5,
  },
  ripstop: {
    tile: 0.024,
    relief: 0.7,
    roughness: 0.58,
    sheen: 0.06,
    tint: 0.12,
    crumple: 0.42,
    height: (u, v, n) => {
      const line = (x: number) => Math.max(0, 1 - Math.abs(((x * 4) % 1) - 0.5) * 14);
      return Math.max(line(u), line(v)) * 0.9 + wave(u * 48) * wave(v * 48) * 0.4 + n(u, v, 32) * 0.2;
    },
  },
  canvas: { tile: 0.026, relief: 0.95, roughness: 0.92, sheen: 0.04, tint: 0.2, crumple: 0.3, height: plain(22, 0.5) },
  poplin: { tile: 0.02, relief: 0.4, roughness: 0.8, sheen: 0.12, tint: 0.07, crumple: 0.34, height: plain(34, 0.2) },
  linen: { tile: 0.034, relief: 0.95, roughness: 0.9, sheen: 0.08, tint: 0.3, crumple: 0.62, height: plain(26, 1.3) },
  twill: { tile: 0.035, relief: 0.8, roughness: 0.88, sheen: 0.1, tint: 0.14, crumple: 0.24, height: twill(22) },
  denim: {
    tile: 0.03,
    relief: 1.05,
    roughness: 0.9,
    sheen: 0.04,
    tint: 0.5,
    crumple: 0.3,
    // White weft shows between the dyed warp threads.
    height: (u, v, n) => twill(16)(u, v, n) * 0.8 + n(u, v, 5) * 0.2 + (n(u, v, 90) > 0.72 ? -0.3 : 0.1),
  },
  corduroy: {
    tile: 0.035,
    relief: 2.6,
    roughness: 0.98,
    sheen: 0.7,
    tint: 0.42,
    crumple: 0.14,
    height: (u, v, n) => wave(u * 11) ** 0.55 * 1.3 + n(u, v, 60) * 0.3,
  },
  jersey: {
    tile: 0.03,
    relief: 0.6,
    roughness: 0.94,
    sheen: 0.22,
    tint: 0.1,
    crumple: 0.26,
    height: (u, v, n) => wave(u * 26 + 0.18 * Math.sin(v * 26 * TAU)) * 0.8 + n(u, v, 48) * 0.35,
  },
  mesh: {
    tile: 0.024,
    relief: 1.25,
    roughness: 0.9,
    sheen: 0.15,
    tint: 0.24,
    crumple: 0.16,
    height: (u, v, n) => {
      // Offset rows of small round cells.
      const row = Math.floor(v * 10);
      const x = ((u * 10 + (row % 2) * 0.5) % 1) - 0.5;
      const y = ((v * 10) % 1) - 0.5;
      return Math.min(1, Math.hypot(x, y) * 2.4) + n(u, v, 40) * 0.2;
    },
  },
  fleece: {
    tile: 0.06,
    relief: 0.8,
    roughness: 1,
    sheen: 0.55,
    tint: 0.16,
    crumple: 0.18,
    height: (u, v, n) => n(u, v, 18) * 0.7 + n(u, v, 52) * 0.6,
  },
  suede: {
    tile: 0.05,
    relief: 0.5,
    roughness: 1,
    sheen: 0.6,
    tint: 0.2,
    crumple: 0.12,
    height: (u, v, n) => n(u, v, 40) * 0.7 + n(u, v, 90) * 0.4,
  },
  leather: {
    tile: 0.05,
    relief: 0.75,
    roughness: 0.38,
    sheen: 0,
    tint: 0.08,
    crumple: 0.2,
    height: (u, v, n) => Math.abs(n(u, v, 34) - 0.5) * 1.5 + n(u, v, 70) * 0.25,
  },
  knit: {
    tile: 0.03,
    relief: 2.1,
    roughness: 1,
    sheen: 0.5,
    tint: 0.3,
    crumple: 0.08,
    // Columns of V-shaped stitches.
    height: (u, v, n) => {
      const x = (u * 8) % 1;
      const lean = Math.abs(x - 0.5) * 2;
      return (1 - lean) * 0.35 + wave(v * 14 + lean * 0.55) * 0.75 * (0.4 + lean * 0.6) + n(u, v, 40) * 0.2;
    },
  },
  acetate: {
    tile: 0.06,
    relief: 0.04,
    roughness: 0.18,
    sheen: 0,
    coat: 1,
    tint: 0.5,
    crumple: 0,
    height: (u, v, n) => n(u, v, 5) * 0.7 + n(u, v, 11) * 0.4,
  },
  rib: {
    tile: 0.024,
    relief: 1.9,
    roughness: 0.95,
    sheen: 0.3,
    tint: 0.26,
    crumple: 0.05,
    height: (u, v, n) => wave(u * 7) ** 0.6 + n(u, v, 40) * 0.2,
  },
  webbing: {
    tile: 0.016,
    relief: 1,
    roughness: 0.8,
    sheen: 0.05,
    tint: 0.2,
    crumple: 0,
    height: (u, v) => wave(v * 10 + Math.abs(((u * 2) % 1) - 0.5) * 2),
  },
  zip: {
    tile: 0.0068,
    relief: 3,
    roughness: 0.3,
    sheen: 0,
    tint: 0.6,
    crumple: 0,
    // Two rows of teeth that interlock down the middle.
    height: (u, v) => {
      const x = u + 0.5 - Math.floor(u + 0.5);
      const row = x > 0.5 ? 0.5 : 0;
      const tooth = wave(v * 3 + row) > 0.45 ? 1 : 0;
      return tooth * (Math.abs(x - 0.5) < 0.34 ? 1 : 0.2);
    },
  },
  foam: {
    tile: 0.05,
    relief: 0.25,
    roughness: 0.72,
    sheen: 0.05,
    tint: 0.04,
    crumple: 0,
    height: (u, v, n) => n(u, v, 60) * 0.7 + n(u, v, 24) * 0.3,
  },
  smooth: { tile: 0.1, relief: 0.12, roughness: 0.5, sheen: 0, tint: 0.02, crumple: 0, height: (u, v, n) => n(u, v, 30) },
};
