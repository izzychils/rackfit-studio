import type { AssetKind } from './schema.ts';

/** Garments cut in sizes, each with its own geometry on the avatar. */
export const isFitted = (kind: AssetKind): boolean => kind === 'top' || kind === 'trousers' || kind === 'skirt';

/** Hung by the waistband instead of the shoulders. */
export const hangsByWaist = (kind: AssetKind): boolean => kind === 'trousers' || kind === 'skirt';

/** Too small to judge from across the room. */
export const isSmall = (kind: AssetKind): boolean => kind === 'shoe' || kind === 'headwear' || kind === 'eyewear';

/** Which part of an outfit a piece fills. Two pieces cannot share one. */
export type Place = 'upper' | 'lower' | 'feet' | 'head' | 'eyes' | 'hand';

export function placeOf(kind: AssetKind): Place {
  switch (kind) {
    case 'top':
      return 'upper';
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
