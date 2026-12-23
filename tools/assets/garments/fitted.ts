import { strainShape } from '../../../src/domain/catalog/assets.ts';
import { PRESETS, type Morph, type PresetId } from '../../../src/domain/avatar/profile.ts';
import type { Reach } from '../body/mannequin.ts';
import { quadsOf, type ClothModel } from '../cloth/model.ts';
import { clamp, type SdfGrid } from '../core/sdf.ts';
import type { Parts } from '../surface/geo.ts';
import type { ShapeTarget } from '../surface/surface.ts';
import { carryPast } from './carry.ts';

/** A garment draped on one body, with blend shapes for larger ones. */
export interface Fitted {
  parts: Parts;
  /** Largest body this size goes around without being stretched. */
  limits: Record<Morph, number>;
  /** Worst body penetration found, in millimetres, before skin tuck. */
  clipMm: number;
}

/** Cloth at rest on one particular body. */
export interface Draped {
  x: Float64Array;
  grid: SdfGrid;
}

export function penetration({ x, grid }: Draped): number {
  let worst = 0;
  for (let i = 0; i < x.length; i += 3) worst = Math.max(worst, -grid.sample(x[i]!, x[i + 1]!, x[i + 2]!));
  return worst;
}

interface Growing {
  presetId: PresetId;
  /** The measurements this garment has to follow. */
  morphs: readonly Morph[];
  limits: Record<Morph, number>;
  model: ClothModel;
  rest: Draped;
  /** Drapes the same cloth over a larger body. */
  drape: (morph: Morph, size: number, reach: number) => Draped;
  /** Turns cloth into something to look at. Its light does not matter here. */
  skin: (draped: Draped) => Parts;
}

/**
 * Fits a garment to every body it may be asked to show. Up to its limit the
 * cloth is draped as it would be in life. Past it the cloth is carried along
 * with the skin, which is a second shape, so bodies it does fit stay exact.
 */
export function growWith({ presetId, morphs, limits, model, rest, drape, skin }: Growing): {
  targets: ShapeTarget[];
  clipMm: number;
} {
  const { range } = PRESETS[presetId];
  const targets: ShapeTarget[] = [];
  const reach: Reach = {};
  const parts = skin(rest);
  let clip = penetration(rest);
  /** The cloth with every measurement at its limit. */
  const taut = rest.x.slice();
  for (const morph of morphs) {
    const [min, max] = range[morph];
    const limit = clamp(limits[morph], min, max);
    const share = (limit - min) / (max - min);
    reach[morph] = share;
    if (share === 0) continue;
    const larger = drape(morph, limit, share);
    clip = Math.max(clip, penetration(larger));
    for (let i = 0; i < taut.length; i++) taut[i]! += larger.x[i]! - rest.x[i]!;
    targets.push({ name: morph, from: parts, to: skin(larger), gain: 1 / share });
  }

  if (morphs.some((m) => reach[m]! < 1)) {
    const { moves, largest } = carryPast({ x: taut, quads: quadsOf(model.panels), presetId, reach });
    const from = skin({ x: taut, grid: rest.grid });
    const end = taut.slice();
    for (const [morph, move] of moves) {
      const to = skin({ x: taut.map((v, i) => v + move[i]!), grid: rest.grid });
      targets.push({ name: strainShape(morph), from, to, gain: 1 });
      for (let i = 0; i < end.length; i++) end[i]! += move[i]!;
    }
    clip = Math.max(clip, penetration({ x: end, grid: largest }));
  }
  return { targets, clipMm: clip * 1000 };
}
