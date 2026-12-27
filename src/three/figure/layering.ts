import { statureOf, type AvatarProfile, type PresetId } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import type { Place } from '@/domain/catalog/kinds';
import type { Under } from '../shaders/layer';

/** Trousers and skirts draw in as they go under a top, and give way to it in depth. */
const UNDER_TOP = { trousers: { narrow: 0.9, depth: 0.016 }, skirt: { narrow: 0.84, depth: 0.012 } } as const;

/** Highest shoulder point and natural waist, in metres, as tools/assets places them. */
const HANGS_FROM: Record<PresetId, { shoulder: number; waist: number }> = {
  man: { shoulder: 1.533, waist: 1.02 },
  woman: { shoulder: 1.42, waist: 0.975 },
};

/**
 * Clothes do not grow with the person in them. On a taller body a piece keeps
 * its length and hangs from a higher point. On a shorter one, trousers that
 * would go through the floor gather up instead.
 */
export function hangs(preset: PresetId, place: Place, stature: number) {
  const from = HANGS_FROM[preset][place === 'lower' ? 'waist' : 'shoulder'];
  const gather = place === 'lower' || place === 'whole' ? Math.min(1, stature) : 1;
  return { position: [0, from * (stature - gather), 0] as const, scale: [1, gather, 1] as const };
}

/** Lowest point of a top on the mannequin as it was modelled, from its spec sheet. */
export const hemOf = (preset: PresetId, { size }: Selection): number =>
  HANGS_FROM[preset].shoulder - (size.garment.length ?? 65) / 100;

/** The same on a body of this height. */
export function hemHeight(preset: PresetId, piece: Selection, stature: number): number {
  const { position, scale } = hangs(preset, 'upper', stature);
  return hemOf(preset, piece) * scale[1] + position[1];
}

/** Below this much, in metres, a top is tucked in instead of showing under the jacket. */
const PEEKS_OUT = 0.13;
/** How far down from the shoulder a collar can be seen, in metres. */
const COLLAR = 0.085;

/** Whether a top is long enough to be seen below a jacket, the way a dress is. */
export const showsBelow = (preset: PresetId, top: Selection, jacket: Selection): boolean =>
  hemOf(preset, jacket) - hemOf(preset, top) > PEEKS_OUT;

/**
 * How a top goes under a jacket. Two layers of cloth are not simulated: what
 * the jacket hides is left out, and the collar gives way to it.
 */
export function beneathJacket(preset: PresetId, top: Selection, jacket: Selection): Under {
  const { shoulder } = HANGS_FROM[preset];
  const sleeveless = (jacket.size.garment.sleeve ?? 0) === 0;
  return {
    // The sleeves under a vest are the outermost thing there, so they keep their place.
    depth: sleeveless ? 0 : 0.012,
    hidden: {
      from: showsBelow(preset, top, jacket) ? hemOf(preset, jacket) + 0.05 : 0,
      to: shoulder - COLLAR,
      // Under a vest the sleeves are in plain view.
      half: sleeveless ? (jacket.size.garment.shoulder ?? 40) / 200 - 0.03 : 9,
    },
  };
}

/**
 * How far a garment draws in under a top. A roomy XL has to draw in further
 * than an M to pass inside the same hem.
 */
export function beneath(cover: Selection, lower: Selection, profile: AvatarProfile): Under {
  const { presetId, dimensions } = profile;
  const stature = statureOf(profile);
  const base = UNDER_TOP[lower.product.asset.kind === 'skirt' ? 'skirt' : 'trousers'];
  const opening = Math.max(cover.size.garment.hem ?? 0, dimensions.hip);
  const passing = lower.size.garment.hip ?? opening;
  // The hem is measured from the floor, and the shader works in the lower piece's own heights.
  const { position, scale } = hangs(presetId, 'lower', stature);
  const hem = (hemHeight(presetId, cover, stature) - position[1]) / scale[1];
  return { hem, depth: base.depth, narrow: base.narrow * Math.min(1, opening / passing) };
}
