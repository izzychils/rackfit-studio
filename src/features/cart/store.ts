import { useEffect } from 'react';
import { z } from 'zod';
import { create } from 'zustand';
import type { AddLines, Added, Cart } from '@/domain/shop/contract';
import { ApiFailure } from '@/lib/api';
import { storedValue } from '@/lib/storage';
import { cartApi, newKey } from './api';
import { useStock } from './stock';

type Line = Pick<AddLines['lines'][number], 'variantId' | 'designId' | 'quantity'>;

/**
 * What was in the cart, kept in this browser as well. A shop without a real
 * database forgets carts when it restarts, and nobody should have to notice.
 */
const backup = storedValue<Line[]>(
  'rackfit.cart',
  z.array(z.object({ variantId: z.string(), designId: z.string(), quantity: z.number().int().min(1).max(20) })).max(60),
  [],
);

interface CartState {
  cart: Cart | null;
  /** The line being changed, or `all` while pieces go in. */
  busy: string | null;
  failure: string | null;
  load: () => Promise<void>;
  /** Puts pieces in. Rejects only when nothing could be added at all. */
  add: (lines: AddLines['lines'], how?: AddLines['how']) => Promise<Added>;
  setQuantity: (id: string, quantity: number) => Promise<void>;
  show: (cart: Cart | null) => void;
}

const messageOf = (error: unknown) =>
  error instanceof ApiFailure ? error.message : 'Something went wrong. Try again in a moment.';

export const useCartStore = create<CartState>()((set, get) => {
  const show = (cart: Cart | null) => {
    set({ cart, failure: null });
    backup.write(
      (cart?.lines ?? []).map(({ variantId, design, quantity }) => ({ variantId, designId: design?.id ?? '', quantity })),
    );
  };
  let loading: Promise<void> | null = null;

  const load = async () => {
    try {
      let cart = await cartApi.read();
      const kept = backup.read();
      if (cart.forgotten && kept.length > 0) {
        // A design lives on the server, so a forgotten one cannot be put back.
        const lines = kept.filter((l) => !l.designId);
        if (lines.length > 0) cart = (await cartApi.add({ lines, how: 'ensure', key: newKey() })).cart;
      }
      show(cart);
    } catch (error) {
      set({ failure: messageOf(error) });
    }
  };

  return {
    cart: null,
    busy: null,
    failure: null,
    show,
    load: () => (loading ??= load().finally(() => (loading = null))),
    add: async (lines, how = 'add') => {
      set({ busy: 'all', failure: null });
      const body = { lines, how, key: newKey() };
      try {
        // The same key goes with the second try, so it can never count twice.
        const added = await cartApi.add(body).catch((error: unknown) => {
          if (error instanceof ApiFailure && error.retryable) return cartApi.add(body);
          throw error;
        });
        show(added.cart);
        return added;
      } catch (error) {
        set({ failure: messageOf(error) });
        throw error;
      } finally {
        set({ busy: null });
        void useStock.getState().refresh();
      }
    },
    setQuantity: async (id, quantity) => {
      set({ busy: id, failure: null });
      try {
        show(await (quantity > 0 ? cartApi.change(id, quantity) : cartApi.remove(id)));
      } catch (error) {
        set({ failure: messageOf(error) });
        // Whatever the server has is the truth. Show that instead of what was asked for.
        await get()
          .load()
          .catch(() => undefined);
        set({ failure: messageOf(error) });
      } finally {
        set({ busy: null });
      }
    },
  };
});

/** The cart, read from the server the first time somebody asks. */
export function useCart(): CartState {
  const state = useCartStore();
  const { cart, load } = state;
  useEffect(() => {
    if (!cart) void load();
  }, [cart, load]);
  return state;
}
