import { cross, unit } from './geo.ts';
import type { Vec3 } from '../core/sdf.ts';

const CELL = 0.009;
const REACH = 0.16;
const RAYS = 28;

/** Evenly spread directions over a hemisphere, weighted towards the normal. */
const HEMISPHERE: Vec3[] = Array.from({ length: RAYS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS);
  const a = i * 2.39996;
  return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)];
});

/**
 * How much ambient light reaches each vertex, found by walking rays through a
 * voxel copy of the garment and the body. This is what makes folds, armpits
 * and the inside of a collar go dark the way they do in a photograph.
 */
export function ambientLight(
  x: Float64Array,
  normals: Float64Array,
  quads: ArrayLike<number>,
  solid: (x: number, y: number, z: number) => boolean = () => false,
): Float64Array {
  const n = x.length / 3;
  const filled = new Set<number>();
  const key = (px: number, py: number, pz: number) =>
    Math.floor(px / CELL) + 400 + (Math.floor(py / CELL) + 400) * 1024 + (Math.floor(pz / CELL) + 400) * 1048576;
  for (let f = 0; f < quads.length; f += 4)
    for (let s = 0.125; s < 1; s += 0.25)
      for (let t = 0.125; t < 1; t += 0.25) {
        const w = [(1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t];
        const p = [0, 1, 2].map((k) => w.reduce((sum, q, c) => sum + q * x[quads[f + c]! * 3 + k]!, 0));
        filled.add(key(p[0]!, p[1]!, p[2]!));
      }
  const out = new Float64Array(n);
  for (let v = 0; v < n; v++) {
    const N: Vec3 = [normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!];
    const T = unit(cross(Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], N));
    const B = cross(N, T);
    let blocked = 0;
    for (const h of HEMISPHERE) {
      const d: Vec3 = [
        T[0] * h[0] + B[0] * h[1] + N[0] * h[2],
        T[1] * h[0] + B[1] * h[1] + N[1] * h[2],
        T[2] * h[0] + B[2] * h[1] + N[2] * h[2],
      ];
      for (let s = 0.02; s < REACH; s += CELL) {
        const p: Vec3 = [x[v * 3]! + d[0] * s, x[v * 3 + 1]! + d[1] * s, x[v * 3 + 2]! + d[2] * s];
        if (!filled.has(key(...p)) && !solid(...p)) continue;
        blocked += 1 - (s / REACH) ** 2;
        break;
      }
    }
    out[v] = 1 - (blocked / RAYS) * 0.92;
  }
  return out;
}

/** Blurs a per-vertex value along the fabric, so light falls off softly. */
export function diffuse(value: Float64Array, quads: ArrayLike<number>, passes: number): Float64Array {
  let now = value;
  for (let pass = 0; pass < passes; pass++) {
    const sum = now.slice();
    const count = new Float64Array(now.length).fill(1);
    for (let f = 0; f < quads.length; f += 4) {
      const mean = (now[quads[f]!]! + now[quads[f + 1]!]! + now[quads[f + 2]!]! + now[quads[f + 3]!]!) / 4;
      for (let k = 0; k < 4; k++) {
        sum[quads[f + k]!]! += mean;
        count[quads[f + k]!]! += 1;
      }
    }
    now = sum.map((s, i) => s / count[i]!);
  }
  return now;
}
