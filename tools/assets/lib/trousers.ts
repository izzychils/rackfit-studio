import { PRESETS, type Morph, type PresetId } from '../../../src/domain/avatar/profile.ts';
import type { GarmentMeasurements } from '../../../src/domain/catalog/schema.ts';
import { BODY_BOUNDS, makeBody, restDims, type Body } from './body.ts';
import { blendCollider, Cloth, gridCollider, type ClothModel, type Collider, type Panel } from './cloth.ts';
import { clamp, lerp, SdfGrid, smoothstep, type Vec3 } from './sdf.ts';
import { addPart, button, clothParts, facing, patch, Surface, withTargets, type Parts } from './skin.ts';

export interface TrouserStyle {
  bend: number;
  thickness: number;
  pockets: 'slant' | 'jean';
}

interface Layout {
  model: ClothModel;
  /** front-left, back-left, front-right, back-right */
  panels: [Panel, Panel, Panel, Panel];
  rowAt: (y: number) => number;
  waistY: number;
  widthAt: (y: number) => number;
}

/** Circumference of an ellipse with semi-axes 1 and r. */
const ringLength = (r: number) => {
  const h = ((1 - r) / (1 + r)) ** 2;
  return Math.PI * (1 + r) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
};

function cut(m: GarmentMeasurements, style: TrouserStyle, body: Body | undefined, cell: number): Layout {
  const need = (k: keyof GarmentMeasurements) => {
    const v = m[k];
    if (v === undefined) throw new Error(`Trouser pattern needs "${k}"`);
    return v / 100;
  };
  const hip = need('hip');
  const waist = need('waist');
  const thigh = need('thigh');
  const hem = need('hem');
  const inseam = need('inseam');
  const waistY = inseam + need('rise');
  const hipY = inseam + 0.1;
  const extension = Math.max(0.02, thigh / 2 - hip / 4);

  const half = Math.max(8, Math.round(thigh / 2 / cell));
  const nu = half + 1;
  const legRows = Math.round(inseam / cell);
  const topRows = Math.round((waistY - inseam) / cell);
  const nv = legRows + topRows + 1;
  const rowY = (j: number) => (j <= legRows ? (j / legRows) * inseam : lerp(inseam, waistY, (j - legRows) / topRows));
  const rowAt = (y: number) => (y <= inseam ? (y / inseam) * legRows : legRows + ((y - inseam) / (waistY - inseam)) * topRows);

  // x runs from the outseam (u=0) to the inseam or centre seam (u=1).
  const edges = (y: number): [outer: number, inner: number] => {
    if (y <= inseam) {
      const t = y / inseam;
      const w = lerp(hem / 2, thigh / 2, t ** 1.25);
      const centre = lerp(0.1, (hip / 4 - extension) / 2, smoothstep(0.2, 1, t));
      return [centre + w / 2, centre - w / 2];
    }
    const inner = -extension * (1 - smoothstep(inseam, inseam + 0.075, y)) ** 2;
    const outer = y < hipY ? hip / 4 : lerp(hip / 4, waist / 4, (y - hipY) / (waistY - hipY));
    return [outer, inner];
  };

  const pos: number[] = [];
  const offset: number[] = [];
  const thick = style.thickness / 100;
  const add = (p: Vec3) => {
    pos.push(...p);
    offset.push(thick / 2 + 0.003);
    return offset.length - 1;
  };
  const lift = body ? body.skeleton.y.crotch - 0.012 - inseam : -waistY;

  const point = (i: number, j: number, hand: 1 | -1, side: 1 | -1): Vec3 => {
    const y = rowY(j);
    const [outer, inner] = edges(y);
    const u = i / half;
    if (!body) return [hand * lerp(outer, inner, u), y + lift, side * (0.005 + 0.018 * Math.sin(u * Math.PI) + thick)];
    const wy = y + lift;
    const leg = body.leg.points;
    let k = 0;
    while (k + 2 < leg.length && leg[k + 1]![1] > wy) k++;
    const t = clamp((wy - leg[k]![1]) / (leg[k + 1]![1] - leg[k]![1]), 0, 1);
    const cx = lerp(leg[k]![0], leg[k + 1]![0], t);
    const cz = lerp(leg[k]![2], leg[k + 1]![2], t);
    const radius = (outer - inner) / Math.PI;
    const a = u * Math.PI;
    const legP: Vec3 = [cx + radius * Math.cos(a), wy, cz + side * radius * Math.sin(a)];
    const ax = (4 * outer) / ringLength(0.78);
    const q = (u * Math.PI) / 2;
    const top: Vec3 = [ax * Math.cos(q), wy, -0.008 + side * ax * 0.78 * Math.sin(q)];
    const w = smoothstep(inseam - 0.02, inseam + 0.1, y);
    return [
      hand * lerp(legP[0], top[0], w),
      wy - 0.02 * u * (1 - w) * smoothstep(inseam - 0.1, inseam, y),
      lerp(legP[2], top[2], w),
    ];
  };

  const make = (hand: 1 | -1, side: 1 | -1, outseam?: Panel, centre?: Panel): Panel => {
    const grid = new Int32Array(nu * nv);
    const flat = new Float64Array(nu * nv * 2);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * nu + i;
        const [outer, inner] = edges(rowY(j));
        flat[k * 2] = hand * lerp(outer, inner, i / half);
        flat[k * 2 + 1] = rowY(j);
        const inseamWeld = i === nu - 1 && j <= legRows;
        const centreWeld = i === nu - 1 && j >= legRows;
        if (outseam && (i === 0 || inseamWeld)) grid[k] = outseam.grid[k]!;
        else if (centre && centreWeld) grid[k] = centre.grid[k]!;
        else grid[k] = add(point(i, j, hand, side));
      }
    return {
      id: `${side > 0 ? 'front' : 'back'}.${hand > 0 ? 'L' : 'R'}`,
      nu,
      nv,
      grid,
      flat,
      facing: (-side * hand) as 1 | -1,
      bend: style.bend,
      material: () => 'shell',
    };
  };
  const fl = make(1, 1);
  const bl = make(1, -1, fl);
  const fr = make(-1, 1, undefined, fl);
  const br = make(-1, -1, fr, bl);
  // The crotch point is where all four panels meet.
  const meet = legRows * nu + nu - 1;
  for (const p of [bl, fr, br]) p.grid[meet] = fl.grid[meet]!;

  const holds: ClothModel['holds'] = [];
  const pinned: number[] = [];
  const pairs: ClothModel['pairs'] = [];
  for (const p of [fl, bl, fr, br])
    for (let j = nv - 3; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const v = p.grid[j * nu + i]!;
        // Worn as if belted: the waistband stays where the waistband goes.
        if (body) holds.push({ v, p: [0, rowY(j) + lift, 0], n: [0, 1, 0], k: 0.3 });
        else if (j === nv - 1) pinned.push(v);
      }
  if (!body)
    for (const [f, k] of [
      [fl, bl],
      [fr, br],
    ] as const)
      for (let q = 0; q < f.grid.length; q++)
        if (f.grid[q] !== k.grid[q])
          pairs.push({ a: f.grid[q]!, b: k.grid[q]!, gap: 0.02 * Math.sin(((q % nu) / half) * Math.PI) + thick });

  return {
    model: {
      position: Float64Array.from(pos),
      offset: Float64Array.from(offset),
      panels: [fl, bl, fr, br],
      pairs,
      holds,
      pinned,
    },
    panels: [fl, bl, fr, br],
    rowAt,
    waistY,
    widthAt: (y) => {
      const [o, i] = edges(y);
      return o - i;
    },
  };
}

function skin(l: Layout, style: TrouserStyle, x: Float64Array): Parts {
  const s = new Surface(l.model, x);
  const parts = clothParts(s);
  const t = style.thickness / 100;
  const [fl, bl, fr, br] = l.panels;
  const last = fl.nu - 1;
  const at = (fromCentreCm: number, y: number): readonly [number, number] => [
    last - (fromCentreCm / 100 / l.widthAt(y)) * last,
    l.rowAt(y),
  ];
  for (const p of l.panels) {
    addPart(parts, 'shell', facing(s, p, 'bottom', t + 0.003));
    // Waistband, then belt loops.
    addPart(
      parts,
      'shell',
      patch(s, p, (a, b) => [a * last, lerp(l.rowAt(l.waistY - 0.038), p.nv - 1, b)], last, 3, 0.0024),
    );
    for (const u of [0.22, 0.72])
      addPart(
        parts,
        'shell',
        patch(s, p, (a, b) => [(u + (a - 0.5) * 0.045) * last, lerp(l.rowAt(l.waistY - 0.048), p.nv - 1, b)], 1, 4, 0.0062),
      );
  }
  // Fly: stitched placket on one side of the centre seam.
  addPart(
    parts,
    'shell',
    patch(
      s,
      fl,
      (a, b) => at(lerp(3.4, 0, a) * (b < 0.25 ? 0.4 + b * 2.4 : 1), lerp(l.waistY - 0.185, l.waistY - 0.04, b)),
      3,
      10,
      0.0018,
    ),
  );
  const [bu, bv] = at(0.9, l.waistY - 0.019);
  addPart(parts, 'metal', button(s, fl, bu, bv, 0.0085, 0.0062));
  const jean = style.pockets === 'jean';
  for (const [front, back] of [
    [fl, bl],
    [fr, br],
  ] as const) {
    const opening = jean
      ? patch(
          s,
          front,
          (a, b) => {
            const u = a * 0.52;
            const y = l.waistY - 0.045 - 0.085 * Math.sqrt(Math.max(0, 1 - (u / 0.53) ** 2)) + (b - 0.5) * 0.012;
            return [u * last, l.rowAt(y)];
          },
          10,
          1,
          0.0022,
        )
      : patch(
          s,
          front,
          (a, b) => [lerp(0.02, 0.22, b) * last + a * 0.09 * last, l.rowAt(lerp(l.waistY - 0.2, l.waistY - 0.045, b))],
          2,
          9,
          0.0026,
        );
    addPart(parts, 'shell', opening);
    const seat = (a: number, b: number) => {
      const dip = b < 0.12 ? 0.014 * (1 - Math.abs(a - 0.5) * 2) : 0;
      return at(lerp(16.5, 4, a), lerp(l.waistY - 0.23, l.waistY - 0.08, b) - dip);
    };
    addPart(parts, 'shell', patch(s, back, seat, 9, jean ? 10 : 2, jean ? 0.0024 : 0.0012));
  }
  return parts;
}

const floor: Collider = { distance: (_x, y) => y, normal: () => [0, 1, 0], friction: 0.5, maxPush: 0.01 };

export interface FittedTrousers {
  parts: Parts;
  limits: Record<Morph, number>;
  clipMm: number;
}

export function fitTrousers(
  presetId: PresetId,
  m: GarmentMeasurements,
  style: TrouserStyle,
  cell = 0.0165,
): FittedTrousers | undefined {
  const { range } = PRESETS[presetId];
  const limits: Record<Morph, number> = {
    chest: range.chest[1],
    shoulder: range.shoulder[1],
    waist: Math.min(range.waist[1], Math.floor(m.waist ?? 0)),
    hip: Math.min(range.hip[1], Math.floor((m.hip ?? 0) - 2)),
  };
  if (limits.waist < range.waist[0] || limits.hip < range.hip[0]) return undefined;

  const rest = makeBody(presetId, restDims(presetId));
  const grid = new SdfGrid(rest.sdf, BODY_BOUNDS, 0.01);
  const l = cut(m, style, rest, cell);
  const cloth = new Cloth(l.model);
  cloth.run(240, [{ ...gridCollider(grid, 0.05), maxPush: 0.03 }, floor], { iterations: 6, damping: 0.95, gravity: 1 });
  cloth.run(1100, [gridCollider(grid, 0.25), floor]);
  cloth.run(600, [gridCollider(grid, 0.6), floor], { damping: 0.975 });
  const settled = cloth.x.slice();
  const base = skin(l, style, settled);
  const worst = (x: Float64Array, g: SdfGrid) => {
    let d = 0;
    for (let i = 0; i < x.length; i += 3) d = Math.max(d, -g.sample(x[i]!, x[i + 1]!, x[i + 2]!));
    return d;
  };
  let clip = worst(settled, grid);
  const targets = (['waist', 'hip'] as const).map((morph) => {
    const [min, max] = range[morph];
    const cm = limits[morph];
    if (cm <= min) return { name: morph as string, parts: base, gain: 0 };
    const full = new SdfGrid(makeBody(presetId, { ...restDims(presetId), [morph]: cm }).sdf, BODY_BOUNDS, 0.01);
    const grown = new Cloth({ ...l.model, position: settled });
    const t = { value: 0 };
    grown.run(560, [blendCollider(grid, full, t, 0.6), floor], {
      damping: 0.97,
      onStep: (i) => (t.value = Math.min(1, i / 340)),
    });
    clip = Math.max(clip, worst(grown.x, full));
    return { name: morph as string, parts: skin(l, style, grown.x), gain: (max - min) / (cm - min) };
  });
  return { parts: withTargets(base, targets), limits, clipMm: clip * 1000 };
}

/** Clipped by the waistband. Origin: top of the waistband. */
export function hangTrousers(m: GarmentMeasurements, style: TrouserStyle, cell = 0.021): Parts {
  const l = cut(m, style, undefined, cell);
  const cloth = new Cloth(l.model);
  cloth.run(1200, [], { damping: 0.985 });
  return skin(l, style, cloth.x);
}
