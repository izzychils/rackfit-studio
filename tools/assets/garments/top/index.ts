import { MORPHS, PRESETS, type Morph, type PresetId } from '../../../../src/domain/avatar/profile.ts';
import type { GarmentMeasurements } from '../../../../src/domain/catalog/schema.ts';
import type { Body } from '../../body/index.ts';
import { blendedField, mannequin } from '../../body/mannequin.ts';
import { blendCollider, gridCollider } from '../../cloth/colliders.ts';
import { Cloth } from '../../cloth/solver.ts';
import { clamp, smoothstep, type SdfGrid } from '../../core/sdf.ts';
import type { Parts } from '../../surface/geo.ts';
import { clothParts, Surface, withTargets, type SurfaceOptions } from '../../surface/surface.ts';
import { growWith, type Fitted } from '../fitted.ts';
import { cutTop, type CutTop } from './cut.ts';
import { dressNeck } from './neck.ts';
import { neckRing } from './neck-ring.ts';
import { planTop } from './plan.ts';
import { hangerColliders, onBody, onHanger } from './stage.ts';
import { cm, type TopStyle } from './style.ts';
import { trimTop } from './trim.ts';

export type { TopStyle } from './style.ts';

const BODY_CELL = 0.0148;
const HANGER_CELL = 0.0152;

function skin(cut: CutTop, style: TopStyle, x: Float64Array, options: SurfaceOptions, body?: SdfGrid): Parts {
  const { ribHem, length } = cut.plan;
  const quilt = style.quilt && {
    pitch: cm(style.quilt.pitch),
    rise: cm(style.quilt.rise),
    from: ribHem + 0.005,
    to: length - 0.07,
  };
  const s = new Surface(cut.model, x, { ...options, ...(quilt && { quilt }) });
  const parts = clothParts(s);
  dressNeck(parts, s, neckRing(s, cut.plan, cut.front, cut.back), style, body);
  trimTop(parts, s, cut, style);
  return parts;
}

/** Largest body each point of this size goes around in real cloth. Past this it is shown stretched. */
export function supportedBody(presetId: PresetId, m: GarmentMeasurements): Record<Morph, number> {
  const { range } = PRESETS[presetId];
  const cap = (morph: Morph, garment: number | undefined, slack = 2) =>
    garment === undefined ? range[morph][1] : Math.min(range[morph][1], Math.floor(garment - slack));
  const coversSeat = (m.length ?? 0) > (presetId === 'man' ? 60 : 56);
  return {
    chest: cap('chest', m.chest),
    waist: cap('waist', m.waist),
    // A ribbed hem stretches over the seat; a plain hem has to clear it.
    hip: m.hip !== undefined && coversSeat ? cap('hip', m.hip) : range.hip[1],
    shoulder: m.sleeve === 0 ? range.shoulder[1] : cap('shoulder', m.shoulder, -2),
  };
}

/** Cloth that stands away from the body is free to move. Cloth that lies on it is not. */
const wornOptions = (body: Body, grid: SdfGrid): SurfaceOptions => ({
  freedom: (p) =>
    smoothstep(0.012, 0.07, grid.sample(p[0], p[1], p[2])) * clamp((body.skeleton.y.shoulder - 0.06 - p[1]) / 0.2, 0, 1),
  solid: (x, y, z) => grid.sample(x, y, z) < 0,
});

export function fitTop(presetId: PresetId, m: GarmentMeasurements, style: TopStyle): Fitted {
  const limits = supportedBody(presetId, m);
  const body = mannequin(presetId);
  const grid = body.field(0.009);
  const cut = cutTop(m, style, BODY_CELL, (plan) => onBody(body, plan));
  const thickness = Math.max(0.0105, cm(style.thickness));
  const cloth = new Cloth(cut.model, { thickness });
  // Lowered on slowly, then left to hang, then held by friction as it settles.
  cloth.run(260, [{ ...gridCollider(grid, 0.05), maxPush: 0.006 }], { iterations: 8, damping: 0.94, gravity: 2 });
  cloth.run(1000, [gridCollider(grid, 0.25)]);
  cloth.run(700, [gridCollider(grid, 0.6)], { damping: 0.97, drag: 0.4 });
  const settled = cloth.x.slice();
  const rest = { x: settled, grid };
  const { targets, clipMm } = growWith({
    presetId,
    morphs: MORPHS,
    limits,
    model: cut.model,
    rest,
    skin: (d) => skin(cut, style, d.x, { ...wornOptions(body, d.grid), unlit: true }, d.grid),
    drape: (morph, size, reach) => {
      const [min] = PRESETS[presetId].range[morph];
      const full = blendedField(presetId, { [morph]: reach });
      // Cuffs travel with the hands when the shoulders widen.
      const shift = morph === 'shoulder' ? (size - min) / 200 : 0;
      const holds = cut.model.holds.map((h) => ({ ...h, p: [h.p[0] + Math.sign(h.p[0]) * shift, h.p[1], h.p[2]] as const }));
      const grown = new Cloth({ ...cut.model, position: settled, holds }, { thickness }, cloth);
      if (morph === 'shoulder') {
        const larger = mannequin(presetId, { shoulder: size });
        for (let i = 0; i < grown.x.length; i += 3) grown.x[i] = larger.warp(grown.x[i]!, grown.x[i + 1]!);
        grown.rest();
        grown.run(360, [gridCollider(full, 0.6)], { damping: 0.96, drag: 0.4 });
      } else {
        const t = { value: 0 };
        grown.run(500, [blendCollider(grid, full, t, 0.5)], {
          damping: 0.96,
          drag: 0.3,
          onStep: (i) => (t.value = Math.min(1, i / 320)),
        });
      }
      return { x: grown.x, grid: full };
    },
  });
  const base = skin(cut, style, settled, wornOptions(body, grid), grid);
  return { parts: withTargets(base, targets), limits, clipMm };
}

/** Same pattern, same cloth, on a hanger instead of a body. Origin: shoulder point. */
export function hangTop(m: GarmentMeasurements, style: TopStyle): Parts {
  const { bar, form, seat, tip } = hangerColliders(planTop(m, style, HANGER_CELL));
  const cut = cutTop(m, style, HANGER_CELL, onHanger, { height: seat, tip });
  const cloth = new Cloth(cut.model, { thickness: Math.max(0.0105, cm(style.thickness)) });
  cloth.run(400, [bar, form], { damping: 0.95, gravity: 4, iterations: 6 });
  cloth.run(1100, [bar, form], { damping: 0.99 });
  cloth.run(500, [bar, form], { damping: 0.965, drag: 0.4 });
  const { length } = cut.plan;
  return skin(cut, style, cloth.x, {
    freedom: (p) => smoothstep(-0.07, -Math.min(0.62, length * 0.9), p[1]) ** 1.2,
  });
}
