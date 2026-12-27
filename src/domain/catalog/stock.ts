import type { Product } from './schema.ts';

/** At or below this the shop says how many are left. */
export const LOW_STOCK = 5;

/**
 * How many are left of one colour in one size, or undefined when the shop has
 * not said. Once it has counted anything, a size it leaves out has none.
 */
export function leftOf(product: Pick<Product, 'stock'>, colorId: string, sizeId: string): number | undefined {
  if (Object.keys(product.stock).length === 0) return undefined;
  return Math.max(0, product.stock[colorId]?.[sizeId] ?? 0);
}

/** Whether somebody could buy this right now, as far as the page knows. The cart always checks again. */
export function canBuy(product: Product, colorId: string, sizeId: string): boolean {
  const color = product.colorways.find((c) => c.id === colorId);
  const size = product.sizes.find((s) => s.id === sizeId);
  return Boolean(color?.available && size?.available) && leftOf(product, colorId, sizeId) !== 0;
}

export type Availability = 'unknown' | 'in-stock' | 'low' | 'sold-out';
export const availabilityOf = (left: number | undefined): Availability =>
  left === undefined ? 'unknown' : left > LOW_STOCK ? 'in-stock' : left > 0 ? 'low' : 'sold-out';

export const availabilityText = (left: number | undefined): string =>
  left === undefined ? '' : left > LOW_STOCK ? 'In stock' : left > 0 ? `Only ${left} left` : 'Sold out';
