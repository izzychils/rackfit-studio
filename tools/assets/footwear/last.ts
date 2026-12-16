import { vertexNormals, type Mesh } from '../core/mesh.ts';
import { clamp, lerp, smoothstep, type Vec3 } from '../core/sdf.ts';

/** Length of the sole, in metres. */
export const LENGTH = 0.29;
/** Points around the outline. */
export const AROUND = 96;

export type Curve = (t: number) => number;

export function curve(keys: readonly (readonly [number, number])[]): Curve {
  return (t) => {
    if (t <= keys[0]![0]) return keys[0]![1];
    for (let i = 0; i + 1 < keys.length; i++) {
      const [a, va] = keys[i]!;
      const [b, vb] = keys[i + 1]!;
      if (t <= b) return lerp(va, vb, smoothstep(a, b, t));
    }
    return keys[keys.length - 1]![1];
  };
}

const plan = curve([
  [0, 0.031],
  [0.18, 0.0345],
  [0.4, 0.0335],
  [0.68, 0.0475],
  [0.8, 0.046],
  [1, 0.034],
]);

/** Half width of the last, heel (0) to toe (1). */
export const halfWidth = (t: number) => {
  const heel = Math.sqrt(Math.max(0, 1 - (1 - clamp(t / 0.11, 0, 1)) ** 2));
  const toe = Math.sqrt(Math.max(0, 1 - clamp((t - 0.8) / 0.2, 0, 1) ** 2.3));
  return plan(t) * heel * toe;
};
export const centreLine = curve([
  [0, 0.001],
  [0.3, 0.003],
  [0.62, 0.001],
  [1, -0.011],
]);

/** The outline, walked once around: 0 = heel, 0.5 = toe, outer side first. */
export function outline(s: number): [x: number, z: number, t: number] {
  const side = s < 0.5 ? 1 : -1;
  const k = s < 0.5 ? s * 2 : 2 - s * 2;
  const t = (1 - Math.cos(k * Math.PI)) / 2;
  return [centreLine(t) + side * halfWidth(t), (t - 0.5) * LENGTH, t];
}

export function inset(s: number, d: number): [number, number, number] {
  const [x, z, t] = outline(s);
  const [ax, az] = outline((s + 0.004) % 1);
  const [bx, bz] = outline((s - 0.004 + 1) % 1);
  const tx = ax - bx;
  const tz = az - bz;
  const l = Math.hypot(tx, tz) || 1;
  return [x - (tz / l) * d, z + (tx / l) * d, t];
}

export type Loop = Vec3[];

export function loft(loops: Loop[], closed = true, shade: (row: number) => number = () => 1): Mesh {
  const n = loops[0]!.length;
  const cols = closed ? n + 1 : n;
  const position = new Float32Array(loops.length * cols * 3);
  const uv = new Float32Array(loops.length * cols * 2);
  const color = new Float32Array(loops.length * cols * 3);
  const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let along = 0;
  loops.forEach((loop, r) => {
    if (r > 0) along += gap(loop[0]!, loops[r - 1]![0]!);
    let around = 0;
    for (let c = 0; c < cols; c++) {
      const p = loop[c % n]!;
      if (c > 0) around += gap(p, loop[c - 1]!);
      const k = r * cols + c;
      position.set(p, k * 3);
      uv.set([around, along], k * 2);
      // Red is light, green is movement in a breeze. Shoes do not move.
      color.set([shade(r), 0, 1], k * 3);
    }
  });
  const index: number[] = [];
  for (let r = 0; r + 1 < loops.length; r++)
    for (let c = 0; c + 1 < cols; c++) {
      const a = r * cols + c;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  const idx = new Uint32Array(index);
  const normal = vertexNormals(position, idx);
  if (closed)
    for (let r = 0; r < loops.length; r++) {
      const a = r * cols * 3;
      const b = a + n * 3;
      const s: Vec3 = [normal[a]! + normal[b]!, normal[a + 1]! + normal[b + 1]!, normal[a + 2]! + normal[b + 2]!];
      const l = Math.hypot(...s) || 1;
      for (let k = 0; k < 3; k++) normal[a + k] = normal[b + k] = s[k]! / l;
    }
  return { position, normal, uv, color, index: idx };
}

export function bezier(a: Vec3, b: Vec3, c: Vec3, d: Vec3, t: number): Vec3 {
  const m = 1 - t;
  const w0 = m * m * m;
  const w1 = 3 * m * m * t;
  const w2 = 3 * m * t * t;
  const w3 = t * t * t;
  return [
    a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3,
    a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3,
    a[2] * w0 + b[2] * w1 + c[2] * w2 + d[2] * w3,
  ];
}

/** A closed loop around the outline. */
export const loopAt = (fn: (s: number) => Vec3): Loop => Array.from({ length: AROUND }, (_, i) => fn(i / AROUND));
