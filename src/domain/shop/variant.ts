/** One colour of one piece in one size: the thing that has a price and a stock count. */
export interface VariantIds {
  productId: string;
  colorId: string;
  sizeId: string;
}

/** The three ids never hold a dot, so this can be taken apart again. */
export const variantId = ({ productId, colorId, sizeId }: VariantIds): string => `${productId}.${colorId}.${sizeId}`;

export function parseVariantId(id: string): VariantIds | null {
  const [productId, colorId, sizeId, ...rest] = id.split('.');
  return productId && colorId && sizeId && rest.length === 0 ? { productId, colorId, sizeId } : null;
}

/** "RF-HALO-BOMBER-LILAC-M". Staff can change it later. */
export const suggestSku = ({ productId, colorId, sizeId }: VariantIds): string =>
  `RF-${productId}-${colorId}-${sizeId}`.toUpperCase();

/** At or below this the shop says how many are left. */
export const LOW_STOCK = 5;

export type Availability = 'in-stock' | 'low' | 'sold-out';
export const availabilityOf = (left: number | undefined): Availability =>
  left === undefined || left > LOW_STOCK ? 'in-stock' : left > 0 ? 'low' : 'sold-out';

export const availabilityText = (left: number | undefined): string =>
  left === undefined || left > LOW_STOCK ? 'In stock' : left > 0 ? `Only ${left} left` : 'Sold out';
