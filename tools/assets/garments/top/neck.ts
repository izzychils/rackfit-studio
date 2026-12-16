import type { Mesh } from '../../core/mesh.ts';
import { lerp, smoothstep, type SdfGrid, type Vec3 } from '../../core/sdf.ts';
import { add, addPart, sheet, unit, type Parts } from '../../surface/geo.ts';
import type { Surface } from '../../surface/surface.ts';
import { hood } from './hood.ts';
import { clearOf, type Clear, type RingPoint } from './neck-ring.ts';
import { layOver, settle } from './settle.ts';
import { cm, type TopStyle } from './style.ts';

const UP: Vec3 = [0, 1, 0];

/** Leaves the cloth the way it was heading, then stands up. */
const heading = (r: RingPoint, along: number, lean: number): Vec3 =>
  unit(add(add([0, 0, 0], r.rise, 1 - along * 0.55), add(UP, r.out, -lean), 0.25 + along * 0.75));

/** A knitted band or a stand: up the outside, over the edge, down the inside. */
function band(ring: readonly RingPoint[], clear: Clear, height: number, lean: number, thick: number, open: boolean): Mesh {
  const steps: [along: number, inset: number, light: number][] = [
    [-0.08, 0, 0.7],
    [0.04, -0.6, 0.86],
    [0.3, -1, 1],
    [0.6, -1, 1],
    [0.88, -0.85, 1],
    [1, -0.2, 0.98],
    [0.97, 0.55, 0.85],
    [0.8, 0.95, 0.6],
    [0.35, 1, 0.42],
    [0, 1, 0.34],
  ];
  const list = open ? [...ring, ring[0]!] : ring;
  const rows = steps.map(([along, inset]) =>
    list.map((r) => {
      const p = add(add(r.p, heading(r, along, lean), height * along), r.out, -inset * thick * 0.5);
      return clear(p, inset > 0 ? 0.0015 : 0.0015 + thick * 0.5);
    }),
  );
  return sheet(settle(rows, !open), {
    closed: !open,
    flip: true,
    light: (r, c) => steps[r]![2] * lerp(0.75, 1, list[c % list.length]!.light),
    free: (_, c) => list[c % list.length]!.free * 0.4,
  });
}

/** The last few centimetres of a zip, running up the front of a stand collar. */
function collarZip(ring: readonly RingPoint[], clear: Clear, height: number, thick: number): Mesh {
  const r = ring[0]!;
  const rows: Vec3[][] = Array.from({ length: 9 }, (_, j) => {
    const along = j / 8;
    const middle = add(add(r.p, heading(r, along, 0.12), height * along), r.out, thick * 0.5 + 0.0018);
    return [-1, -0.4, 0.4, 1].map((k) => clear(add(middle, [1, 0, 0], k * 0.0034), 0.004 + (Math.abs(k) < 1 ? 0.0012 : 0)));
  });
  return sheet(rows, { flip: true, uv: (j, c) => [((c - 1.5) / 3) * 0.0068, (j / 8) * height] });
}

/** Shirt collar: a stand around the neck with a leaf folded over it. */
function collar(ring: readonly RingPoint[], clear: Clear, camp: boolean, thick: number): Mesh {
  const stand = camp ? 0.012 : 0.03;
  const fall = camp ? 0.05 : 0.046;
  const point = camp ? 0.03 : 0.026;
  const list = [...ring, ring[0]!];
  const last = list.length - 1;
  const steps = 18;
  const rows: Vec3[][] = [];
  const light: number[] = [];
  for (let j = 0; j <= steps; j++) {
    const t = j / steps;
    light.push(t < 0.2 ? lerp(0.45, 0.95, t / 0.2) : t < 0.7 ? 1 : 0.42);
    rows.push(
      list.map((r, c) => {
        const around = c / last;
        const end = Math.min(around, 1 - around);
        const nose = 1 - smoothstep(0, 0.11, end);
        const hand = around < 0.5 ? 1 : -1;
        // Only the first few degrees are cut away, for the opening.
        const root = add(r.p, [hand, 0, 0], 0.0035 * nose);
        const height = stand * lerp(0.72, 1, smoothstep(0, 0.14, end));
        const crest = add(add(root, UP, height), r.out, -0.002);
        const reach = fall + point * nose ** 1.6;
        // Steep in front and behind, flatter where it lies along the shoulder.
        const tilt = (camp ? 0.42 : 0.95) - (camp ? 0.2 : 0.5) * Math.sin(Math.PI * smoothstep(0.1, 0.95, r.back));
        const down = add(unit(add(r.out, UP, -tilt)), [hand, 0, 0], 0.34 * nose);
        const leaf = (k: number, under: number) => {
          const arch = 0.006 * Math.sin(Math.min(1, k * 2.2) * Math.PI);
          return add(add(add(crest, down, reach * k), r.out, arch), UP, under);
        };
        if (t < 0.2) return add(root, UP, height * (t / 0.2));
        if (t < 0.28) return add(add(crest, UP, 0.0025), r.out, 0.0015 + (t - 0.2) * 0.03);
        if (t < 0.72) return leaf((t - 0.28) / 0.44, 0);
        return leaf(1 - (t - 0.72) / 0.28, -thick - 0.001);
      }),
    );
  }
  const gap = (r: number) => (r / steps < 0.28 ? 0.0015 : r / steps < 0.72 ? 0.005 + thick : 0.003);
  return sheet(settle(layOver(rows, gap, clear), false, 2), {
    light: (r, c) => light[r]! * lerp(0.8, 1, list[c]!.light),
    free: (_, c) => list[c]!.free * 0.5,
  });
}

/** Adds whatever goes on the neckline to a garment. */
export function dressNeck(parts: Parts, s: Surface, ring: readonly RingPoint[], style: TopStyle, body?: SdfGrid): void {
  const clear = clearOf(s, ring, body);
  const thick = Math.max(0.0028, cm(style.thickness) * 0.9);
  switch (style.neckline) {
    case 'crew':
    case 'vee':
    case 'scoop':
      addPart(parts, 'rib', band(ring, clear, cm(style.ribNeck), 0.5, thick, false));
      break;
    case 'stand': {
      const zip = style.closure === 'zip' || style.closure === 'half-zip';
      const height = cm(style.ribNeck || 5);
      addPart(parts, style.ribNeck > 0 ? 'rib' : 'shell', band(ring, clear, height, 0.12, thick, zip));
      if (zip) addPart(parts, 'zip', collarZip(ring, clear, height, thick));
      break;
    }
    case 'collar':
    case 'camp':
      addPart(parts, 'shell', collar(ring, clear, style.neckline === 'camp', thick));
      break;
    case 'hood':
      addPart(parts, 'shell', hood(ring, clear));
  }
}
