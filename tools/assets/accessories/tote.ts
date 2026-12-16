import { smoothPath } from '../core/curve.ts';
import { lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { addPart, sheet, type Parts } from '../surface/geo.ts';
import { tube } from '../surface/trims.ts';

const WIDTH = 0.36;
const HEIGHT = 0.36;
const DEPTH = 0.1;
/** From the top of the handles to the rim of the bag. */
const DROP = 0.2;

/** A canvas tote. Origin: where a hand holds the handles. */
export function buildTote(): Parts {
  const parts: Parts = new Map();
  const around = 88;
  const at = (c: number, k: number, inner: boolean): Vec3 => {
    const a = (c / around) * Math.PI * 2;
    const power = 0.42;
    const round = (v: number) => Math.sign(v) * Math.abs(v) ** power;
    // Full at the base, pressed flat towards the rim, with a soft slouch.
    const full = lerp(1, 0.34, smoothstep(0.1, 0.95, k));
    const slouch = 0.006 * Math.sin(a * 3 + k * 6) * smoothstep(0.1, 0.6, k) * (1 - smoothstep(0.85, 1, k));
    const inset = inner ? 0.0065 : 0;
    const x = round(Math.sin(a)) * (WIDTH / 2 - inset - 0.006 * Math.sin(k * Math.PI));
    const z = round(Math.cos(a)) * ((DEPTH / 2) * full - inset) + slouch;
    const sag = 0.008 * (1 - Math.abs(Math.sin(a))) * smoothstep(0.8, 1, k);
    return [x, -DROP - HEIGHT * (1 - k) - sag, z];
  };
  const rows = 22;
  const loop = (k: number, inner: boolean) => Array.from({ length: around }, (_, c) => at(c, k, inner));
  const outside = Array.from({ length: rows + 1 }, (_, r) => loop(r / rows, false));
  const inside = [1, 0.97, 0.8, 0.55, 0.3].map((k) => loop(k, true));
  const base = Array.from({ length: around }, (): Vec3 => [0, -DROP - HEIGHT, 0]);
  addPart(
    parts,
    'shell',
    sheet([base, ...outside, ...inside], {
      closed: true,
      flip: true,
      light: (r) => (r > rows + 2 ? lerp(0.5, 0.22, (r - rows - 2) / 3) : lerp(0.72, 1, smoothstep(0, 6, r))),
      free: (r) => (r > 0 && r <= rows + 1 ? 0.12 : 0.05),
    }),
  );
  for (const k of [0.925, 0.985])
    addPart(
      parts,
      'stitch',
      sheet(
        [-0.0014, 0.0014].map((w) =>
          Array.from({ length: around }, (_, c): Vec3 => {
            const p = at(c, k + w, false);
            return [p[0] * 1.003, p[1], p[2] + Math.sign(p[2]) * 0.0009];
          }),
        ),
        { closed: true, flip: true, uv: (r, c) => [c * 0.0092, r * 2 - 1] },
      ),
    );
  for (const side of [-1, 1]) {
    // Each handle runs down the face of the bag and is sewn on.
    const z = (k: number) => side * ((DEPTH / 2) * lerp(1, 0.34, smoothstep(0.1, 0.95, k)) + 0.003);
    const keys: Vec3[] = [];
    for (const hand of [-1, 1]) {
      const leg: Vec3[] = [
        [hand * 0.078, -DROP - 0.1, z(0.72)],
        [hand * 0.078, -DROP - 0.05, z(0.86)],
        [hand * 0.077, -DROP, z(1)],
        [hand * 0.07, -DROP * 0.55, side * 0.015],
        [hand * 0.045, -DROP * 0.14, side * 0.01],
      ];
      keys.push(...(hand < 0 ? leg : [[0, 0, side * 0.009] as Vec3, ...leg.reverse()]));
    }
    const path = smoothPath(keys, 5);
    const flat = tube(path, 0.0105, 1, 10, 0.05);
    for (let i = 0; i < flat.position.length; i += 3) {
      const ring = path[Math.floor(i / 3 / 10)]!;
      flat.position[i + 2] = ring[2] + (flat.position[i + 2]! - ring[2]) * 0.22;
    }
    addPart(parts, 'trim', flat);
  }
  return parts;
}
