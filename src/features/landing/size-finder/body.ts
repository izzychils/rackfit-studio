import { assets } from '@/content/manifest';
import { wardrobe } from '@/content';
import { applyVolume, defaultProfile, PRESETS, setDimension, type AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { dress } from '@/domain/styling/outfit';

const { defaults, range } = PRESETS.man;
export const [CHEST_MIN, CHEST_MAX] = range.chest;
export const CHEST_START = defaults.chest;

/** A broad chest over a lean waist, so the jacket is what changes. */
const WAIST_MAX = 100;
const HIP_MAX = 108;

/** The jacket this page uses to explain sizes. Always the built-in one, whatever is for sale. */
export const JACKET = wardrobe.find('halo-bomber')!;
const COLOR = 'lilac';

/** A whole body around one chest measurement, so nobody gets a barrel on stilts. */
export function bodyFor(chest: number): AvatarProfile {
  const volume =
    chest < defaults.chest
      ? (0.5 * (chest - CHEST_MIN)) / (defaults.chest - CHEST_MIN)
      : 0.5 + (0.5 * (chest - defaults.chest)) / (CHEST_MAX - defaults.chest);
  const grown = applyVolume(defaultProfile('man', 'tone-4'), volume);
  const { waist, hip } = grown.dimensions;
  const [narrow, wide] = range.shoulder;
  const shoulder =
    volume < 0.5
      ? narrow + (defaults.shoulder - narrow) * (volume / 0.5)
      : // A broad chest comes with broad shoulders a little before it reaches the end of the scale.
        defaults.shoulder + (wide - defaults.shoulder) * Math.min(1, ((volume - 0.5) / 0.5) * 1.2);
  return setDimension(
    {
      ...grown,
      dimensions: {
        ...grown.dimensions,
        shoulder: Math.ceil(shoulder),
        waist: Math.min(waist, WAIST_MAX),
        hip: Math.min(hip, HIP_MAX),
      },
    },
    'chest',
    chest,
    'slider',
  );
}

/** The jacket in one size, over jeans and trainers that fit. */
export function outfitFor(profile: AvatarProfile, sizeId: string): Selection[] {
  const jacket = wardrobe.resolve({ productId: JACKET.id, colorId: COLOR, sizeId });
  const rest = dress(wardrobe, assets, profile, [
    { productId: 'anchor-tee', colorId: 'chalk' },
    { productId: 'drift-jean', colorId: 'rinse' },
    { productId: 'orbit-low', colorId: 'bone-lilac' },
  ]);
  return jacket ? [jacket, ...rest] : rest;
}

/** From just over the head to the knee. The jacket is the subject. */
export const FINDER_SUBJECT = { x: 0, y: 1.16, width: 0.98, height: 1.4 };
