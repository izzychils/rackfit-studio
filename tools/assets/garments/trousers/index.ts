import { PRESETS, type Morph, type PresetId } from '../../../../src/domain/avatar/profile.ts';
import type { GarmentMeasurements } from '../../../../src/domain/catalog/schema.ts';
import { blendedField, mannequin } from '../../body/mannequin.ts';
import { blendCollider, floor, gridCollider, type Collider } from '../../cloth/colliders.ts';
import { Cloth } from '../../cloth/solver.ts';
import { smoothstep, type SdfGrid } from '../../core/sdf.ts';
import type { Parts } from '../../surface/geo.ts';
import { clothParts, Surface, withTargets, type SurfaceOptions } from '../../surface/surface.ts';
import { growWith, type Fitted } from '../fitted.ts';
import { cutTrousers, type CutTrousers } from './cut.ts';
import { planTrousers } from './plan.ts';
import type { TrouserStyle } from './style.ts';
import { trimTrousers } from './trim.ts';

export type { TrouserStyle } from './style.ts';

const BODY_CELL = 0.0155;
const HANGER_CELL = 0.0165;
const THICKNESS = 0.0105;

function skin(cut: CutTrousers, style: TrouserStyle, x: Float64Array, options: SurfaceOptions): Parts {
  const s = new Surface(cut.model, x, options);
  const parts = clothParts(s);
  trimTrousers(parts, s, cut, style);
  return parts;
}

const wornOptions = (grid: SdfGrid, crotch: number): SurfaceOptions => ({
  freedom: (p) => smoothstep(0.012, 0.06, grid.sample(p[0], p[1], p[2])) * smoothstep(crotch + 0.02, crotch - 0.25, p[1]),
  solid: (x, y, z) => grid.sample(x, y, z) < 0,
});

export function fitTrousers(presetId: PresetId, m: GarmentMeasurements, style: TrouserStyle): Fitted {
  const { range } = PRESETS[presetId];
  const limits: Record<Morph, number> = {
    chest: range.chest[1],
    shoulder: range.shoulder[1],
    waist: Math.min(range.waist[1], Math.floor((m.waist ?? 0) * (style.elastic ? 1.12 : 1))),
    hip: Math.min(range.hip[1], Math.floor((m.hip ?? 0) - 2)),
  };
  const body = mannequin(presetId);
  const { crotch } = body.skeleton.y;
  const grid = body.field(0.009);
  const cut = cutTrousers(planTrousers(m, style, BODY_CELL), style, body);
  const cloth = new Cloth(cut.model, { thickness: THICKNESS });
  cloth.run(260, [{ ...gridCollider(grid, 0.05), maxPush: 0.006 }, floor], { iterations: 8, damping: 0.94, gravity: 1 });
  cloth.run(1000, [gridCollider(grid, 0.25), floor]);
  cloth.run(700, [gridCollider(grid, 0.6), floor], { damping: 0.97, drag: 0.4 });
  const settled = cloth.x.slice();
  const { targets, clipMm } = growWith({
    presetId,
    morphs: ['waist', 'hip'],
    limits,
    model: cut.model,
    rest: { x: settled, grid },
    skin: (d) => skin(cut, style, d.x, { ...wornOptions(d.grid, crotch), unlit: true }),
    drape: (morph, _size, reach) => {
      const full = blendedField(presetId, { [morph]: reach });
      const grown = new Cloth({ ...cut.model, position: settled }, { thickness: THICKNESS }, cloth);
      const t = { value: 0 };
      grown.run(500, [blendCollider(grid, full, t, 0.5), floor], {
        damping: 0.96,
        drag: 0.3,
        onStep: (i) => (t.value = Math.min(1, i / 320)),
      });
      return { x: grown.x, grid: full };
    },
  });
  const base = skin(cut, style, settled, wornOptions(grid, crotch));
  return { parts: withTargets(base, targets), limits, clipMm };
}

/** Clipped by the waistband. Origin: top of the waistband. */
export function hangTrousers(m: GarmentMeasurements, style: TrouserStyle): Parts {
  const plan = planTrousers(m, style, HANGER_CELL);
  const cut = cutTrousers(plan, style, undefined);
  const cloth = new Cloth(cut.model, { thickness: 0.0115 });
  const crotch = plan.inseam - plan.waistY;
  // A slim form in each leg, so the cloth hangs as a tube and not as a sheet.
  const form: Collider = {
    distance: (x, y, z) => (y > crotch - 0.03 ? 1 : (Math.hypot((Math.abs(x) - 0.098) / 0.05, z / 0.026) - 1) * 0.026),
    normal: (x, _y, z) => [(Math.sign(x) * (Math.abs(x) - 0.098)) / 0.05 ** 2, 0, z / 0.026 ** 2],
    friction: 0.04,
    maxPush: 0.002,
  };
  cloth.run(300, [form], { damping: 0.95, gravity: 4, iterations: 6 });
  cloth.run(1000, [form], { damping: 0.988 });
  cloth.run(400, [form], { damping: 0.965, drag: 0.4 });
  return skin(cut, style, cloth.x, { freedom: (p) => smoothstep(-0.1, -plan.waistY * 0.95, p[1]) ** 1.1 });
}
