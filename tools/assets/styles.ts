import type { TopStyle } from './lib/pattern.ts';
import type { ShoeStyle } from './lib/shoe.ts';
import type { TrouserStyle } from './lib/trousers.ts';

/** Construction details per product. Measurements live in the catalogue. */
export const topStyles: Record<string, TopStyle> = {
  'halo-bomber': {
    neckline: 'stand',
    ribHem: 6,
    ribCuff: 6,
    ribNeck: 4.2,
    closure: 'zip',
    pockets: 'welt',
    bend: 0.16,
    thickness: 0.5,
  },
  'field-overshirt': {
    neckline: 'collar',
    ribHem: 0,
    ribCuff: 0,
    ribNeck: 0,
    closure: 'buttons',
    pockets: 'chest',
    bend: 0.3,
    thickness: 0.2,
  },
  'dock-hoodie': {
    neckline: 'hood',
    ribHem: 6.5,
    ribCuff: 6.5,
    ribNeck: 0,
    closure: 'none',
    pockets: 'kangaroo',
    bend: 0.32,
    thickness: 0.5,
  },
  'loft-crew': {
    neckline: 'crew',
    ribHem: 6,
    ribCuff: 6,
    ribNeck: 2.4,
    closure: 'none',
    pockets: 'none',
    bend: 0.28,
    thickness: 0.4,
  },
  'anchor-tee': {
    neckline: 'crew',
    ribHem: 0,
    ribCuff: 0,
    ribNeck: 2.2,
    closure: 'none',
    pockets: 'none',
    bend: 0.18,
    thickness: 0.15,
  },
  'terrace-long-sleeve': {
    neckline: 'crew',
    ribHem: 0,
    ribCuff: 4.5,
    ribNeck: 1.9,
    closure: 'none',
    pockets: 'none',
    bend: 0.1,
    thickness: 0.12,
  },
  'relay-vest': {
    neckline: 'stand',
    ribHem: 0,
    ribCuff: 0,
    ribNeck: 5.5,
    closure: 'zip',
    pockets: 'welt',
    bend: 0.5,
    thickness: 1.1,
  },
  'mason-chore-coat': {
    neckline: 'collar',
    ribHem: 0,
    ribCuff: 0,
    ribNeck: 0,
    closure: 'buttons',
    pockets: 'patch',
    bend: 0.42,
    thickness: 0.25,
  },
};

export const trouserStyles: Record<string, TrouserStyle> = {
  'column-trouser': { bend: 0.22, thickness: 0.2, pockets: 'slant' },
  'drift-jean': { bend: 0.4, thickness: 0.25, pockets: 'jean' },
  'tide-short': { bend: 0.3, thickness: 0.18, pockets: 'slant' },
};

export const shoeStyles: Record<string, ShoeStyle> = {
  'orbit-low': { collar: 0.086, laces: true, heel: 0.034, forefoot: 0.026, mark: 'arc' },
  'kite-mid': { collar: 0.122, laces: true, heel: 0.03, forefoot: 0.024, mark: 'panel' },
  'pier-slip-on': { collar: 0.08, laces: false, heel: 0.026, forefoot: 0.022, mark: 'none' },
};
