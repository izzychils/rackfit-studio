import type { Body } from '../body/index.ts';
import { smoothPath } from '../core/curve.ts';
import type { Vec3 } from '../core/sdf.ts';
import { add, addPart, cross, Geo, sub, unit, type Parts } from '../surface/geo.ts';
import { tube } from '../surface/trims.ts';
import { headForm } from './head-form.ts';

const SIDES = 48;

/** Rounded-square frames that sit on the nose. Origin: head centre. */
export function buildSunglasses(body: Body): Parts {
  const parts: Parts = new Map();
  const at = headForm(body);
  // Rests where the bridge of the nose meets the brow.
  const bridge = at(0, -0.1, 0.006);
  const y = bridge[1] - 0.006;
  const front = Math.max(bridge[2], at(0.32, -0.1, 0.011)[2]);
  for (const side of [-1, 1]) {
    const centre: Vec3 = [side * 0.0335, y, front - 0.0035];
    const turn = side * 0.13;
    const place = (u: number, v: number, w: number): Vec3 => [
      centre[0] + u * Math.cos(turn) + w * Math.sin(turn),
      centre[1] + v,
      centre[2] - u * Math.sin(turn) + w * Math.cos(turn),
    ];
    const edge = (i: number, scale: number): [number, number] => {
      const a = (i / SIDES) * Math.PI * 2;
      const round = (v: number, r: number) => Math.sign(v) * Math.abs(v) ** 0.62 * r * scale;
      return [round(Math.cos(a), 0.0265), round(Math.sin(a), 0.0215)];
    };
    const loop = Array.from({ length: SIDES + 1 }, (_, i) => {
      const [u, v] = edge(i % SIDES, 1);
      return place(u, v, 0);
    });
    addPart(parts, 'shell', tube(loop, 0.0024, 1, 10));
    const g = new Geo();
    const n = unit(cross(sub(place(1, 0, 0), place(0, 0, 0)), sub(place(0, 1, 0), place(0, 0, 0))));
    const middle = g.vertex(place(0, 0, 0.0022), n, [0, 0]);
    const rim = Array.from({ length: SIDES }, (_, i) => {
      const [u, v] = edge(i, 0.98);
      return g.vertex(place(u, v, 0), unit(add(n, unit(sub(place(u, v, 0), place(0, 0, 0))), 0.16)), [u, v]);
    });
    for (let i = 0; i < SIDES; i++) g.idx.push(middle, rim[i]!, rim[(i + 1) % SIDES]!);
    addPart(parts, 'lens', g.mesh());

    // The arm hugs the side of the head and hooks down at the end.
    const hinge = place(side * 0.0275, 0.0085, -0.0005);
    const temple = [1.02, 1.35, 1.65, 1.95].map((a) => {
      const p = at(side * a, 0.03, 0.0045);
      return [p[0], y + 0.008, p[2]] as Vec3;
    });
    const end = temple[3]!;
    const arm = [
      hinge,
      ...temple,
      [end[0] * 0.985, end[1] - 0.012, end[2] - 0.012] as Vec3,
      [end[0] * 0.96, end[1] - 0.026, end[2] - 0.019] as Vec3,
    ];
    addPart(parts, 'shell', tube(smoothPath(arm), 0.0019, 1, 8));
    addPart(parts, 'metal', tube([add(hinge, [0, -0.0035, 0]), add(hinge, [0, 0.0035, 0])], 0.0024, 1, 8));
  }
  const span = Array.from({ length: 9 }, (_, i): Vec3 => {
    const k = (i / 8) * 2 - 1;
    return [k * 0.0085, y + 0.0065 + 0.0035 * (1 - k * k), front - 0.0015];
  });
  addPart(parts, 'shell', tube(span, 0.0022, 1, 8));
  return parts;
}
