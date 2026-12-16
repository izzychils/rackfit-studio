import type { GarmentMeasurements } from '../../../src/domain/catalog/schema.ts';
import { MORPHS, PRESETS, type Morph, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { BODY_BOUNDS, makeBody, restDims } from './body.ts';
import { blendCollider, Cloth, gridCollider, type Collider } from './cloth.ts';
import { cutTop, type TopLayout, type TopStyle } from './pattern.ts';
import { lerp, roundCone, SdfGrid } from './sdf.ts';
import { addPart, button, clothParts, facing, patch, Surface, tube, withTargets, type Parts } from './skin.ts';

/** Keeps trims aligned to real centimetres on every size. */
function trimTop(parts: Parts, s: Surface, l: TopLayout, style: TopStyle): void {
  const { front, back, collar, centre } = l;
  const t = style.thickness / 100;
  /** Centimetres from centre front, and metres up from the hem, to panel coordinates. */
  const at = (xCm: number, y: number): readonly [number, number] => [
    centre + (xCm / 100 / l.halfWidthAt(y)) * centre,
    l.rowAt(y),
  ];
  const rect =
    (x0: number, x1: number, y0: number, y1: number, skew = 0) =>
    (a: number, b: number) =>
      at(lerp(x0, x1, a) + skew * (b - 0.5), lerp(y0, y1, b));

  for (const p of [front, back]) addPart(parts, l.ribRows > 0 ? 'rib' : 'shell', facing(s, p, 'bottom', t + 0.004));
  for (const p of l.sleeves) addPart(parts, style.ribCuff > 0 ? 'rib' : 'shell', facing(s, p, 'end', t + 0.003));

  // Centre front runs past the armhole, where rows are no longer level.
  const topRow = front.nv - 1;
  const cellCm = (l.halfWidthAt(l.length * 0.6) / centre) * 100;
  const strip =
    (w: number, from: number, to: number, shift = 0) =>
    (a: number, b: number) =>
      [centre + (shift + lerp(-w / 2, w / 2, a)) / cellCm, lerp(from, to, b)] as const;

  if (style.closure === 'zip') {
    addPart(parts, 'trim', patch(s, front, strip(2.6, 0, topRow), 4, topRow, 0.0022 + t * 0.3));
    addPart(parts, 'metal', patch(s, front, strip(0.62, 0, topRow), 2, topRow * 2, 0.0042 + t * 0.3));
    if (collar && style.neckline === 'stand') {
      const wrap = (w: number) => (a: number, b: number) => [lerp(0, w, a), lerp(0, collar.nv - 1, b)] as const;
      const c = 1.3 / cellCm;
      addPart(parts, 'trim', patch(s, collar, wrap(c), 2, collar.nv - 1, 0.0022 + t * 0.3));
      addPart(
        parts,
        'trim',
        patch(s, collar, (a, b) => [collar.nu - 1 - c + a * c, b * (collar.nv - 1)], 2, collar.nv - 1, 0.0022 + t * 0.3),
      );
      addPart(parts, 'metal', patch(s, collar, wrap(0.31 / cellCm), 1, (collar.nv - 1) * 2, 0.0042 + t * 0.3));
      addPart(
        parts,
        'metal',
        patch(
          s,
          collar,
          (a, b) => [collar.nu - 1 - (0.31 / cellCm) * (1 - a), b * (collar.nv - 1)],
          1,
          (collar.nv - 1) * 2,
          0.0042 + t * 0.3,
        ),
      );
    }
    addPart(parts, 'metal', patch(s, front, strip(0.9, topRow - 2.6, topRow - 0.6), 2, 3, 0.0062 + t * 0.3));
  }
  if (style.closure === 'buttons') {
    addPart(parts, 'shell', patch(s, front, strip(3.4, 0, topRow), 4, topRow, 0.0026));
    for (let k = 0; k < 6; k++)
      addPart(parts, 'trim', button(s, front, centre, lerp(l.rowAt(0.09), topRow - 1.2, k / 5), 0.0082, 0.0062));
  }

  const chestY = l.length - 0.285;
  for (const side of [-1, 1]) {
    if (style.pockets === 'chest') {
      addPart(
        parts,
        'shell',
        patch(s, front, rect(side * 10.5 - 5.8, side * 10.5 + 5.8, chestY - 0.075, chestY + 0.052), 8, 9, 0.0026, {
          puff: 0.002,
        }),
      );
      addPart(
        parts,
        'shell',
        patch(s, front, rect(side * 10.5 - 6.1, side * 10.5 + 6.1, chestY + 0.02, chestY + 0.066), 8, 3, 0.0062),
      );
      const [u, v] = at(side * 10.5, chestY + 0.029);
      addPart(parts, 'trim', button(s, front, u, v, 0.0066, 0.011));
    }
    if (style.pockets === 'welt')
      addPart(parts, 'trim', patch(s, front, rect(side * 14 - 1.1, side * 14 + 1.1, 0.12, 0.27, side * -5), 3, 10, 0.0036));
    if (style.pockets === 'patch')
      addPart(parts, 'shell', patch(s, front, rect(side * 13 - 8, side * 13 + 8, 0.06, 0.245), 10, 12, 0.0028, { puff: 0.004 }));
  }
  if (style.pockets === 'patch')
    addPart(parts, 'shell', patch(s, front, rect(5, 16, chestY - 0.07, chestY + 0.055), 8, 9, 0.0028, { puff: 0.002 }));
  if (style.pockets === 'kangaroo') {
    const y0 = l.rowAt(0.062) < l.ribRows ? 0.07 : 0.066;
    const y1 = y0 + 0.2;
    // The hand openings slant in, like a real kangaroo pocket.
    addPart(
      parts,
      'shell',
      patch(
        s,
        front,
        (a, b) => at(lerp(-1, 1, a) * (b < 0.35 ? 17 : lerp(17, 10.5, (b - 0.35) / 0.65)), lerp(y0, y1, b)),
        18,
        14,
        0.0045,
        { puff: 0.006 },
      ),
    );
  }
  if (style.neckline === 'hood' && collar) {
    for (const side of [-1, 1]) {
      const root = s.at(front, centre + side * 2.6, topRow - 1.5);
      const points = Array.from({ length: 12 }, (_, i) => {
        const k = i / 11;
        const q = s.at(front, centre + side * (2.6 - k * 0.7), topRow - 1.5 - (k * 15) / cellCm);
        const lift = 0.006 + 0.004 * Math.sin(k * 9);
        return [q.p[0] + q.n[0] * lift, Math.max(q.p[1], root.p[1] - k * 0.16), q.p[2] + q.n[2] * lift] as const;
      });
      addPart(
        parts,
        'cord',
        tube(
          points.map((p) => [...p]),
          0.0034,
        ),
      );
    }
  }
}

function skin(l: TopLayout, style: TopStyle, x: Float64Array): Parts {
  const s = new Surface(l.model, x);
  const parts = clothParts(s);
  trimTop(parts, s, l, style);
  return parts;
}

const bodyGrids = new Map<string, SdfGrid>();
function bodyGrid(presetId: PresetId, morph?: Morph, cm?: number): { grid: SdfGrid; body: ReturnType<typeof makeBody> } {
  const dims = restDims(presetId);
  if (morph && cm !== undefined) dims[morph] = cm;
  const body = makeBody(presetId, dims);
  const key = `${presetId}:${JSON.stringify(dims)}`;
  let grid = bodyGrids.get(key);
  if (!grid) bodyGrids.set(key, (grid = new SdfGrid(body.sdf, BODY_BOUNDS, 0.01)));
  return { grid, body };
}

/**
 * Largest body each point of this size can physically go around. Past this the
 * app shows "preview unavailable" instead of stretching a mesh that would rip.
 */
export function supportedBody(presetId: PresetId, m: GarmentMeasurements): Record<Morph, number> | undefined {
  const { range } = PRESETS[presetId];
  const clearance = 2;
  const cap = (morph: Morph, garment: number | undefined, slack = clearance) =>
    garment === undefined ? range[morph][1] : Math.min(range[morph][1], Math.floor(garment - slack));
  const seat = presetId === 'man' ? 50 : 46;
  const coversSeat = (m.length ?? 0) > seat + 10;
  const limits: Record<Morph, number> = {
    chest: cap('chest', m.chest),
    waist: cap('waist', m.waist),
    // A ribbed hem stretches over the seat; a plain hem has to clear it.
    hip: m.hip !== undefined && coversSeat ? cap('hip', m.hip) : range.hip[1],
    shoulder: cap('shoulder', m.shoulder, -2),
  };
  return MORPHS.every((k) => limits[k] >= range[k][0]) ? limits : undefined;
}

export interface FittedTop {
  parts: Parts;
  limits: Record<Morph, number>;
  /** Worst body penetration found, in millimetres, before skin tuck. */
  clipMm: number;
}

export function fitTop(presetId: PresetId, m: GarmentMeasurements, style: TopStyle, cell = 0.0155): FittedTop | undefined {
  const limits = supportedBody(presetId, m);
  if (!limits) return undefined;
  const { grid, body } = bodyGrid(presetId);
  const l = cutTop(m, style, { kind: 'body', body }, cell);
  const cloth = new Cloth(l.model);
  cloth.run(240, [{ ...gridCollider(grid, 0.05), maxPush: 0.03 }], { iterations: 6, damping: 0.95, gravity: 2 });
  cloth.run(1100, [gridCollider(grid, 0.3)]);
  cloth.run(600, [gridCollider(grid, 0.6)], { damping: 0.975 });
  const settled = cloth.x.slice();
  const base = skin(l, style, settled);
  let clip = penetration(settled, grid);

  const targets = MORPHS.map((morph) => {
    const [min, max] = PRESETS[presetId].range[morph];
    const cm = limits[morph];
    if (cm <= min) return { name: morph as string, parts: base, gain: 0 };
    const full = bodyGrid(presetId, morph, cm);
    // Cuffs travel with the hands when the shoulders widen.
    const shift = morph === 'shoulder' ? (cm - min) / 200 : 0;
    const holds = l.model.holds.map((h) => ({ ...h, p: [h.p[0] + Math.sign(h.p[0]) * shift, h.p[1], h.p[2]] as const }));
    const grown = new Cloth({ ...l.model, position: settled, holds });
    if (morph === 'shoulder') {
      for (let i = 0; i < grown.x.length; i += 3) grown.x[i] = full.body.warp(grown.x[i]!, grown.x[i + 1]!);
      grown.rest();
      grown.run(400, [gridCollider(full.grid, 0.6)], { damping: 0.97 });
    } else {
      const t = { value: 0 };
      grown.run(560, [blendCollider(grid, full.grid, t, 0.6)], {
        damping: 0.97,
        onStep: (i) => (t.value = Math.min(1, i / 340)),
      });
    }
    clip = Math.max(clip, penetration(grown.x, full.grid));
    return { name: morph as string, parts: skin(l, style, grown.x), gain: (max - min) / (cm - min) };
  });
  return { parts: withTargets(base, targets), limits, clipMm: clip * 1000 };
}

function penetration(x: Float64Array, grid: SdfGrid): number {
  let worst = 0;
  for (let i = 0; i < x.length; i += 3) worst = Math.max(worst, -grid.sample(x[i]!, x[i + 1]!, x[i + 2]!));
  return worst;
}

export const HANGER_HALF_WIDTH = 0.205;

/** Same pattern, same cloth, on a hanger instead of a body. Origin: shoulder point. */
export function hangTop(m: GarmentMeasurements, style: TopStyle, cell = 0.019): Parts {
  const tip = Math.min(HANGER_HALF_WIDTH, (m.shoulder ?? 44) / 200 - 0.015);
  const barTop = (x: number) => lerp(-0.006, -0.052, x / tip) + lerp(0.012, 0.014, x / tip);
  const l = cutTop(m, style, { kind: 'hanger', halfWidth: tip, barTop }, cell);
  const cloth = new Cloth(l.model);
  const bar = roundCone([0, -0.006, 0], [tip, -0.052, 0.004], 0.012, 0.014);
  const hanger: Collider = { distance: (x, y, z) => bar(Math.abs(x), y, z), friction: 0.5, maxPush: 0.02 };
  // Sleeves settle beside the body panel, not through it. The push is gentle so
  // it guides the cloth rather than flinging it off the hanger.
  const sleeve = new Set<number>();
  for (const p of l.sleeves) for (let r = 0; r < p.nv; r++) for (let c = 4; c < p.nu; c++) sleeve.add(p.grid[r * p.nu + c]!);
  const side = (m.chest ?? 100) / 400 - 0.02;
  const torso: Collider = {
    distance: (x, y, _z, v) => (sleeve.has(v) && y < -0.2 ? Math.abs(x) - side : 1),
    normal: (x) => [Math.sign(x), 0, 0],
    friction: 0.02,
    maxPush: 0.0006,
  };
  // Stands in for the tissue roll shops put inside a collar.
  const neck: Collider = {
    distance: (x, y, z) => (y < -0.09 ? 1 : (Math.hypot(x / 0.062, z / 0.036) - 1) * 0.036),
    normal: (x, _y, z) => {
      const n = Math.hypot(x / 0.062 ** 2, z / 0.036 ** 2) || 1;
      return [x / 0.062 ** 2 / n, 0, z / 0.036 ** 2 / n];
    },
    friction: 0.2,
    maxPush: 0.003,
  };
  cloth.run(400, [hanger, torso, neck], { damping: 0.96, gravity: 4 });
  cloth.run(1300, [hanger, torso, neck], { damping: 0.992 });
  cloth.run(500, [hanger, torso, neck], { damping: 0.97 });
  return skin(l, style, cloth.x);
}
