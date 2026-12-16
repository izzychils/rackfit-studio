import type { ShoeStyle } from '../footwear/index.ts';

export const shoeStyles: Record<string, ShoeStyle> = {
  'orbit-low': { shape: 'sneaker', collar: 0.086, laces: true, heel: 0.034, forefoot: 0.026, mark: 'arc' },
  'kite-mid': { shape: 'sneaker', collar: 0.122, laces: true, heel: 0.03, forefoot: 0.024, mark: 'panel' },
  'pier-slip-on': { shape: 'sneaker', collar: 0.08, laces: false, heel: 0.026, forefoot: 0.022, mark: 'none' },
  'pulse-runner': { shape: 'runner', collar: 0.094, laces: true, heel: 0.046, forefoot: 0.036, mark: 'wave' },
  'court-high': { shape: 'sneaker', collar: 0.145, laces: true, heel: 0.032, forefoot: 0.025, mark: 'arc' },
  'borough-chelsea': { shape: 'boot', collar: 0.185, laces: false, heel: 0.034, forefoot: 0.02, mark: 'none' },
  'penny-loafer': { shape: 'loafer', collar: 0.073, laces: false, heel: 0.025, forefoot: 0.015, mark: 'none' },
  'dune-slide': { shape: 'slide', collar: 0.05, laces: false, heel: 0.036, forefoot: 0.028, mark: 'none' },
};
