import { catalog } from '@/content';
import type { Selection } from '@/domain/catalog/catalog';
import { leftOf } from '@/domain/catalog/stock';
import type { Wanted } from '@/domain/shop/basket';

/**
 * How many are left, as far as this page knows. An outfit may hold a piece from
 * the built-in wardrobe, so the shop's own copy is always the one that is asked.
 */
export function stockOf({ product, colorway, size }: Selection): number | undefined {
  const listed = catalog.listed(product.id);
  return listed && leftOf(listed, colorway.id, size.id);
}

/** Whether the shop would sell this right now. The cart checks again. */
export function isForSale(selection: Selection): boolean {
  const { product, colorway, size } = selection;
  const listed = catalog.listed(product.id);
  const open = (list: readonly { id: string; available: boolean }[] | undefined, id: string) =>
    list?.find((x) => x.id === id)?.available ?? false;
  return open(listed?.colorways, colorway.id) && open(listed?.sizes, size.id) && stockOf(selection) !== 0;
}

export const wanted = ({ product, colorway, size }: Selection): Wanted => ({
  productId: product.id,
  colorId: colorway.id,
  sizeId: size.id,
  name: product.name,
});
