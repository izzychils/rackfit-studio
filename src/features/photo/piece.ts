import { toVariantId, type Selection } from '@/domain/catalog/catalog';

/** All the photo flow needs to know. Nothing here is about 3D, so any product will do. */
export interface TryOnPiece {
  variantId: string;
  name: string;
  colorLabel: string;
  /** Whether the shop has a garment picture for this colour. */
  offered: boolean;
}

export const toTryOnPiece = ({ product, colorway }: Selection): TryOnPiece => ({
  variantId: toVariantId(product.id, colorway.id),
  name: product.name,
  colorLabel: colorway.label,
  offered: product.modes.includes('photo') && colorway.photo && colorway.available,
});
