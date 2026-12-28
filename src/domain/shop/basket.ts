import { z } from 'zod';
import type { Product } from '../catalog/schema.ts';
import { canBuy, leftOf } from '../catalog/stock.ts';
import { MAX_QUANTITY, variantKey, type Cart, type CartLine, type VariantIds } from './cart.ts';

/**
 * What somebody has picked before they have an account. It names pieces and
 * counts them, and never a price: prices are looked up when it is shown, and
 * the shop works out the real total once it is in an account's cart.
 */
const itemSchema = z.object({
  productId: z.string(),
  colorId: z.string(),
  sizeId: z.string(),
  name: z.string(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  /** Why the shop would not take it into the account. It waits here until somebody decides. */
  refused: z.string().nullable(),
});
export type BasketItem = z.output<typeof itemSchema>;
export type Basket = readonly BasketItem[];

export const basketSchema = z.array(itemSchema).max(60);

export type Wanted = VariantIds & { name: string };

/** Finds a piece in the shop as it is right now. */
export type Lookup = (productId: string) => Product | undefined;

const same = (a: VariantIds, b: VariantIds) => variantKey(a) === variantKey(b);

export const holds = (items: readonly VariantIds[], piece: VariantIds): boolean => items.some((i) => same(i, piece));

const GONE = 'This is not for sale any more.';

/** Why this many cannot be bought, in the shop's own words, or null when they can. */
export function problemOf(piece: VariantIds, quantity: number, product: Product | undefined): string | null {
  const known =
    product?.colorways.some((c) => c.id === piece.colorId && c.available) &&
    product.sizes.some((s) => s.id === piece.sizeId && s.available);
  if (!product || !known) return GONE;
  if (!canBuy(product, piece.colorId, piece.sizeId)) return 'This has just sold out.';
  const left = leftOf(product, piece.colorId, piece.sizeId);
  return left !== undefined && left < quantity ? `Only ${left} left.` : null;
}

/** Sets how many there are of a piece. None takes it out. */
export function withQuantity(items: Basket, piece: Wanted, quantity: number): Basket {
  if (quantity <= 0) return items.filter((i) => !same(i, piece));
  const { productId, colorId, sizeId, name } = piece;
  const next = { productId, colorId, sizeId, name, quantity: Math.min(quantity, MAX_QUANTITY), refused: null };
  return holds(items, piece) ? items.map((i) => (same(i, piece) ? next : i)) : [...items, next];
}

/** The basket the way the shop shows a cart. It is an estimate until the shop has it. */
export function basketCart(items: Basket, find: Lookup): Cart {
  const lines = items.map((item): CartLine => {
    const product = find(item.productId);
    const color = product?.colorways.find((c) => c.id === item.colorId);
    const size = product?.sizes.find((s) => s.id === item.sizeId);
    const unitPrice = product && color && size ? product.price.amount : null;
    return {
      id: variantKey(item),
      productId: item.productId,
      name: product?.name ?? item.name,
      colorId: item.colorId,
      color: color?.label ?? item.colorId,
      sizeId: item.sizeId,
      size: size?.label ?? item.sizeId,
      picture: null,
      unitPrice,
      quantity: item.quantity,
      total: unitPrice === null ? null : unitPrice * item.quantity,
      left: product ? (leftOf(product, item.colorId, item.sizeId) ?? null) : null,
      problem: problemOf(item, item.quantity, product),
    };
  });
  const good = lines.filter((l) => !l.problem);
  const subtotal = good.reduce((sum, l) => sum + (l.total ?? 0), 0);
  return {
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    currency: items.map((i) => find(i.productId)?.price.currency).find(Boolean) ?? 'NGN',
    subtotal,
    deliveryFee: null,
    total: subtotal,
    ready: lines.length > 0 && good.length === lines.length,
  };
}
