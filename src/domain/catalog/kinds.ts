import type { AssetKind, Category } from './schema.ts';

/** Garments cut in sizes, each with its own geometry on the avatar. */
export const isFitted = (kind: AssetKind): boolean => kind === 'top' || kind === 'trousers' || kind === 'skirt';

/** Hung by the waistband instead of the shoulders. */
export const hangsByWaist = (kind: AssetKind): boolean => kind === 'trousers' || kind === 'skirt';

/** Too small to judge from across the room. */
export const isSmall = (kind: AssetKind): boolean => kind === 'shoe' || kind === 'headwear' || kind === 'eyewear';

/** The parts of an outfit, from the skin outwards. Two pieces cannot share one. */
export const PLACES = ['upper', 'lower', 'whole', 'outer', 'feet', 'head', 'eyes', 'hand'] as const;
export type Place = (typeof PLACES)[number];

export const PLACE_LABEL: Record<Place, string> = {
  upper: 'Top',
  lower: 'Bottom',
  whole: 'One-piece',
  outer: 'Outerwear',
  feet: 'Shoes',
  head: 'Hat',
  eyes: 'Glasses',
  hand: 'Bag',
};

/** What cannot be worn together with it. A dress takes the place of a top and a bottom. */
export const conflictsWith = (place: Place): readonly Place[] =>
  place === 'whole' ? ['upper', 'lower'] : place === 'upper' || place === 'lower' ? ['whole'] : [];

/** Which part of an outfit a piece fills. */
export function placeOf({ category, asset }: { category: Category; asset: { kind: AssetKind } }): Place {
  switch (asset.kind) {
    case 'top':
      return category === 'outerwear' ? 'outer' : category === 'one-piece' ? 'whole' : 'upper';
    case 'trousers':
    case 'skirt':
      return 'lower';
    case 'shoe':
      return 'feet';
    case 'headwear':
      return 'head';
    case 'eyewear':
      return 'eyes';
    case 'bag':
      return 'hand';
  }
}
