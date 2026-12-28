import { catalog } from '@/content';
import { basketSchema, holds, problemOf, withQuantity, type Basket, type BasketItem, type Wanted } from '@/domain/shop/basket';
import { variantKey, type Cart } from '@/domain/shop/cart';
import { ApiFailure } from '@/lib/api';
import { storedValue } from '@/lib/storage';
import { cartApi } from './api';

const KEY = 'rackfit.basket';
const stored = storedValue<BasketItem[]>(KEY, basketSchema, []);

/** A piece the shop would not put in the cart, and its reason. */
export interface Refused {
  name: string;
  reason: string;
}

/** The basket of somebody without an account. It stays in this browser until they have one. */
export const basket = {
  read: (): Basket => stored.read(),
  write: (items: Basket): Basket => {
    if (items.length > 0) stored.write([...items]);
    else stored.clear();
    return items;
  },
  /** Another tab changed it. */
  watch: (changed: () => void): void => window.addEventListener('storage', (e) => e.key === KEY && changed()),
};

/** Puts pieces in the basket, except what the shop has none of. */
export function fillBasket(pieces: readonly Wanted[], how: 'add' | 'ensure'): { items: Basket; refused: Refused[] } {
  const refused: Refused[] = [];
  let items = basket.read();
  for (const piece of pieces) {
    if (how === 'ensure' && holds(items, piece)) continue;
    const quantity = (items.find((i) => variantKey(i) === variantKey(piece))?.quantity ?? 0) + 1;
    const reason = problemOf(piece, quantity, catalog.listed(piece.productId));
    if (reason) refused.push({ name: piece.name, reason });
    else items = withQuantity(items, piece, quantity);
  }
  return { items: basket.write(items), refused };
}

/** Whether the shop said no to this piece, and not that it could not answer. */
export const isRefusal = (error: unknown): error is ApiFailure =>
  error instanceof ApiFailure && (error.status === 409 || (error.status === 404 && error.code !== 'NOT_OPEN'));

/** One tab at a time, or two of them would each bring the whole basket. */
const alone = <T>(work: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks ? (navigator.locks.request(KEY, work) as Promise<T>) : work();

export interface Moved {
  cart: Cart;
  /** By variant, what is in the cart now because of this. */
  landed: string[];
  /** What the shop changed on the way, in words. */
  notes: string[];
  /** What it would not take. */
  left: Basket;
}

/**
 * Brings the basket into the account that has just been signed in to. Where
 * both hold a piece the larger number counts, so doing it twice, or losing the
 * answer half-way, never buys anything twice. Each piece leaves the basket only
 * once the shop has it. What the shop refuses stays, with its reason.
 */
export const moveBasket = (retry = false): Promise<Moved> =>
  alone(async () => {
    let cart = await cartApi.read();
    const landed: string[] = [];
    const notes: string[] = [];
    for (const item of basket.read()) {
      if (item.refused && !retry) continue;
      const put = async (quantity: number) => {
        const there = cart.lines.find((l) => variantKey(l) === variantKey(item));
        if (there && there.quantity >= quantity) return;
        cart = await (there ? cartApi.change(there.id, quantity) : cartApi.add(item, quantity));
      };
      let refused: string | null = null;
      try {
        await put(item.quantity);
      } catch (error) {
        if (!isRefusal(error)) throw error;
        // Some are better than none, as long as it says so.
        const some = error.code === 'NOT_ENOUGH' && error.inStock ? error.inStock : 0;
        refused = error.message;
        if (some > 0 && some < item.quantity)
          await put(some).then(
            () => {
              refused = null;
              notes.push(`Only ${some} of ${item.name} ${some === 1 ? 'was' : 'were'} left, so ${some} went in.`);
            },
            (second: unknown) => {
              if (!isRefusal(second)) throw second;
            },
          );
      }
      const now = basket.read();
      if (refused === null) {
        landed.push(variantKey(item));
        basket.write(withQuantity(now, item, 0));
      } else basket.write(now.map((i) => (variantKey(i) === variantKey(item) ? { ...i, refused } : i)));
    }
    return { cart, landed, notes, left: basket.read() };
  });
