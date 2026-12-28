import type { Colorway, Finish } from '@/domain/catalog/schema';
import type { Surface } from '../fabrics/weaves';

/** Mesh names written by tools/assets. Each one is a material slot. */
export const SLOTS = [
  'shell',
  'sleeve',
  'rib',
  'cuff',
  'trim',
  'stitch',
  'button',
  'zip',
  'metal',
  'cord',
  'lining',
  'lens',
  'sole',
  'rubber',
] as const;
export type Slot = (typeof SLOTS)[number];

/** Red, green and blue as light, from 0 to 1. Not the numbers of a hex code, which are bent for screens. */
export type Light = readonly [r: number, g: number, b: number];

const straighten = (s: number) => (s < 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);

export const lightOf = (hex: string): Light => [
  straighten(parseInt(hex.slice(1, 3), 16) / 255),
  straighten(parseInt(hex.slice(3, 5), 16) / 255),
  straighten(parseInt(hex.slice(5, 7), 16) / 255),
];

export const mixLight = (a: Light, b: Light, t: number): Light => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const mix = (hex: string, towards: string, amount: number) => mixLight(lightOf(hex), lightOf(towards), amount);

const lightness = (hex: string) => {
  const [r, g, b] = lightOf(hex);
  return 0.21 * r + 0.72 * g + 0.07 * b;
};

/** Thread a shade off the cloth. Denim gets the copper thread denim is sewn with. */
function thread(hex: string, finish: Finish): Light {
  if (finish === 'denim' && lightness(hex) < 0.5) return lightOf('#c08a4c');
  return lightness(hex) > 0.4 ? mix(hex, '#4a3f3a', 0.3) : mix(hex, '#ffffff', 0.34);
}

/** What a colourway means for each part of a garment. */
export function slotLight(slot: Slot, { hex, trimHex }: Pick<Colorway, 'hex' | 'trimHex'>, finish: Finish): Light {
  switch (slot) {
    case 'shell':
      return lightOf(hex);
    case 'sleeve':
    case 'rib':
    case 'cuff':
    case 'trim':
      return lightOf(trimHex);
    case 'stitch':
      return thread(hex, finish);
    case 'button':
      return lightness(hex) > 0.5 ? mix(trimHex, '#5a4a3c', 0.55) : mix(trimHex, '#f2ece0', 0.62);
    case 'zip':
    case 'metal':
      return lightOf('#a9aab2');
    case 'cord':
      return mix(hex, '#ffffff', 0.72);
    case 'lining':
      return mix(trimHex, '#2a2530', 0.35);
    case 'lens':
      return lightOf('#1b1a20');
    case 'sole':
      return lightOf('#f1ede4');
    case 'rubber':
      return mix(trimHex, '#c9b48f', 0.4);
  }
}

export function slotSurface(slot: Slot, finish: Finish): Surface {
  switch (slot) {
    case 'shell':
      return finish;
    case 'sleeve':
      return 'leather';
    case 'rib':
    case 'cuff':
      return finish === 'knit' && slot === 'cuff' ? 'knit' : 'rib';
    case 'trim':
      return finish === 'suede' || finish === 'canvas' || finish === 'leather' ? 'suede' : 'webbing';
    case 'cord':
    case 'stitch':
      return 'webbing';
    case 'zip':
      return 'zip';
    case 'lining':
      return 'jersey';
    case 'sole':
    case 'rubber':
      return 'foam';
    case 'button':
    case 'metal':
    case 'lens':
      return 'smooth';
  }
}

interface Polish {
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  shine?: number;
}

/** Hard parts that are not cloth. */
export const SLOT_POLISH: Partial<Record<Slot, Polish>> = {
  metal: { roughness: 0.28, metalness: 0.95, shine: 1.3 },
  zip: { roughness: 0.36, metalness: 0.85, shine: 1.2 },
  button: { roughness: 0.32, clearcoat: 0.6 },
  lens: { roughness: 0.06, clearcoat: 1, shine: 1.6 },
};
