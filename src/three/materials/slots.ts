import { Color } from 'three';
import type { Colorway, Finish } from '@/domain/catalog/schema';
import type { Surface } from '../fabrics/weaves';

/** Mesh names written by tools/assets. Each one is a material slot. */
export type Slot =
  | 'shell'
  | 'sleeve'
  | 'rib'
  | 'cuff'
  | 'trim'
  | 'stitch'
  | 'button'
  | 'zip'
  | 'metal'
  | 'cord'
  | 'lining'
  | 'lens'
  | 'sole'
  | 'rubber';

const mix = (hex: string, towards: string, amount: number) => new Color(hex).lerp(new Color(towards), amount);

const lightness = (hex: string) => {
  const c = new Color(hex);
  return 0.21 * c.r + 0.72 * c.g + 0.07 * c.b;
};

/** Thread a shade off the cloth. Denim gets the copper thread denim is sewn with. */
function thread(hex: string, finish: Finish): Color {
  if (finish === 'denim' && lightness(hex) < 0.5) return new Color('#c08a4c');
  return lightness(hex) > 0.4 ? mix(hex, '#4a3f3a', 0.3) : mix(hex, '#ffffff', 0.34);
}

/** What a colourway means for each slot. */
export function slotColor(slot: Slot, colorway: Colorway, finish: Finish): Color {
  const { hex, trimHex } = colorway;
  switch (slot) {
    case 'shell':
      return new Color(hex);
    case 'sleeve':
    case 'rib':
    case 'cuff':
    case 'trim':
      return new Color(trimHex);
    case 'stitch':
      return thread(hex, finish);
    case 'button':
      return lightness(hex) > 0.5 ? mix(trimHex, '#5a4a3c', 0.55) : mix(trimHex, '#f2ece0', 0.62);
    case 'zip':
    case 'metal':
      return new Color('#a9aab2');
    case 'cord':
      return mix(hex, '#ffffff', 0.72);
    case 'lining':
      return mix(trimHex, '#2a2530', 0.35);
    case 'lens':
      return new Color('#1b1a20');
    case 'sole':
      return new Color('#f1ede4');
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
