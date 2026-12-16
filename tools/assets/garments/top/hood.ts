import type { Mesh } from '../../core/mesh.ts';
import { lerp, smoothstep, type Vec3 } from '../../core/sdf.ts';
import { add, sheet } from '../../surface/geo.ts';
import type { Clear, RingPoint } from './neck-ring.ts';
import { layOver, settle } from './settle.ts';

/** Once around the cross-section of a hood that is lying down. */
const PROFILE: [up: number, out: number, drop: number, light: number][] = [
  [0, 0, 0, 0.35],
  [0.5, 0.1, 0, 0.5],
  [0.92, 0.22, 0, 0.78],
  [1.04, 0.42, 0, 0.98],
  [1, 0.66, 0.04, 1],
  [0.86, 0.88, 0.16, 1],
  [0.7, 1, 0.34, 1],
  [0.55, 1.02, 0.54, 1],
  [0.4, 0.95, 0.74, 1],
  [0.25, 0.8, 0.9, 0.95],
  [0.12, 0.55, 1, 0.8],
  [0.04, 0.3, 0.97, 0.55],
  [0, 0.12, 0.7, 0.4],
];

/** A hood worn down: a deep soft roll that lies on the shoulders and back. */
export function hood(ring: readonly RingPoint[], clear: Clear): Mesh {
  const list = [...ring, ring[0]!];
  const last = list.length - 1;
  const rows = PROFILE.map(([up, out, drop]) =>
    list.map((r, c): Vec3 => {
      const around = (c / last) * Math.PI * 2;
      const end = Math.min(c / last, 1 - c / last);
      const hand = c / last < 0.5 ? 1 : -1;
      const { back } = r;
      // Cloth this thick settles into a few slow folds, deepest at the sides.
      const fold = 1 + 0.12 * Math.sin(around * 3 + 0.6) * Math.sin(around) + 0.07 * Math.sin(around * 7 + 1.9);
      const height = lerp(0.034, 0.066, smoothstep(0.05, 0.6, back)) * (1 + 0.05 * Math.sin(around * 5));
      const bulk = lerp(0.03, 0.06, smoothstep(0.08, 0.5, back)) * fold;
      // It lies flat over the shoulder line and falls away in front and behind.
      const fall = 0.012 + 0.036 * (1 - smoothstep(0.05, 0.42, back)) + 0.19 * smoothstep(0.58, 1, back);
      const root = add(r.p, [hand, 0, 0], 0.006 * (1 - smoothstep(0, 0.05, end)));
      return add(add(root, [0, 1, 0], height * up - fall * drop), r.out, bulk * out);
    }),
  );
  const gap = (r: number) => 0.002 + 0.006 * Math.min(1, PROFILE[r]![2] * 3);
  return sheet(settle(layOver(rows, gap, clear), false, 3), {
    light: (r, c) => PROFILE[r]![3] * lerp(0.85, 1, list[c]!.light),
    free: (r) => PROFILE[r]![2] * 0.35,
  });
}
