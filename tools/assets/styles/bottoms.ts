import type { SkirtStyle } from '../garments/skirt/index.ts';
import type { TrouserStyle } from '../garments/trousers/index.ts';

export const trouserStyles: Record<string, TrouserStyle> = {
  'column-trouser': { bend: 0.22, thickness: 0.2, pockets: 'slant', crease: true },
  'drift-jean': { bend: 0.38, thickness: 0.24, pockets: 'jean', topstitch: true },
  'tide-short': { bend: 0.28, thickness: 0.18, pockets: 'slant', elastic: true, topstitch: true },
  'ridge-cargo': { bend: 0.32, thickness: 0.2, pockets: 'cargo', topstitch: true },
  'ease-jogger': { bend: 0.28, thickness: 0.4, pockets: 'slant', ribCuff: 6, elastic: true },
  'canyon-cord': { bend: 0.3, thickness: 0.26, pockets: 'slant', topstitch: true },
};

export const skirtStyles: Record<string, SkirtStyle> = {
  'lumen-pleat-skirt': { bend: 0.15, thickness: 0.14, pleats: 14 },
  'meadow-midi': { bend: 0.13, thickness: 0.12, pleats: 9 },
};
