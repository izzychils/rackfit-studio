import type { Product } from '../catalog/schema.ts';
import type { FitPoint } from '../measurements.ts';

/**
 * How a size sits at one point of the body, in words anyone would use. It is a
 * first look for people who have not measured themselves. The full comparison,
 * with every point and its reasons, is in engine.ts.
 */
export type Glance = 'too-small' | 'snug' | 'right' | 'loose' | 'oversized';

export interface SizeGlance {
  sizeId: string;
  label: string;
  garmentCm: number;
  /** What is left between body and cloth. Below zero, the cloth does not go round. */
  roomCm: number;
  glance: Glance;
}

/** With less than this, cloth without stretch meets on the body but cannot be worn. */
const LEAST_ROOM = 2;
/** Past the intended room by this much, a piece stops being loose and becomes a look. */
const OVERSIZED_AFTER = 8;

/** Every size of a piece against one body measurement, smallest first. */
export function glanceAt(product: Product, point: FitPoint, bodyCm: number): SizeGlance[] {
  const band = product.easeBands[point];
  if (!band) return [];
  return product.sizes.flatMap((size) => {
    const garmentCm = size.garment[point];
    if (garmentCm === undefined || !size.available) return [];
    const roomCm = Math.round((garmentCm - bodyCm) * 10) / 10;
    const judge = (): Glance => {
      // A band that starts below zero belongs to a cut that is meant to stretch over the body.
      if (roomCm < band.min) return roomCm < Math.min(LEAST_ROOM, band.min) ? 'too-small' : 'snug';
      if (roomCm <= band.max) return 'right';
      return roomCm <= band.max + OVERSIZED_AFTER ? 'loose' : 'oversized';
    };
    return [{ sizeId: size.id, label: size.label, garmentCm, roomCm, glance: judge() }];
  });
}

/** The size nearest to how the piece was meant to sit. */
export function nearest(sizes: readonly SizeGlance[], product: Product, point: FitPoint): SizeGlance | undefined {
  const band = product.easeBands[point];
  if (!band) return undefined;
  const miss = ({ roomCm }: SizeGlance) => Math.max(band.min - roomCm, roomCm - band.max, 0);
  return sizes.reduce<SizeGlance | undefined>((best, s) => (best && miss(best) <= miss(s) ? best : s), undefined);
}
