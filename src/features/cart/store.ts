import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { catalog } from '@/content';
import { basketCart, holds, withQuantity, type Basket, type Wanted } from '@/domain/shop/basket';
import type { Cart, CartLine } from '@/domain/shop/cart';
import { useAuth, whenAccountChanges } from '@/features/auth/store';
import { ApiFailure, messageOf } from '@/lib/api';
import { cartApi } from './api';
import { basket, fillBasket, isRefusal, moveBasket, type Refused } from './basket';

interface CartState {
  /** The account's cart, as the shop last said it is. Null until it has. */
  cart: Cart | null;
  /** Nobody is signed in, so the basket in this browser is the cart. */
  guest: boolean;
  /** The basket. With an account it only holds what the shop would not take from it. */
  basket: Basket;
  /** The line being changed, or `all` while pieces go in. */
  busy: string | null;
  failure: string | null;
  /** What went in by itself after signing in, by variant. */
  landed: readonly string[];
  load: () => Promise<void>;
  /** Puts pieces in, one after another. Resolves to what was refused, or to null when the shop did not answer. */
  add: (pieces: readonly Wanted[], how?: 'add' | 'ensure') => Promise<Refused[] | null>;
  setQuantity: (line: CartLine, quantity: number) => Promise<void>;
  /** Asks the shop again about the pieces that it refused. */
  retry: () => Promise<void>;
  /** Lets go of a piece that the shop refused. */
  forget: (piece: Wanted) => void;
}

const lineIn = ({ productId, colorId, sizeId, name }: CartLine): Wanted => ({ productId, colorId, sizeId, name });

export const useCartStore = create<CartState>()((set, get) => {
  const show = (cart: Cart) => set({ cart, guest: false, failure: null });
  const showBasket = (items: Basket = basket.read()) => set({ cart: null, guest: true, basket: items, failure: null });
  let loading: Promise<void> | null = null;

  const putIn = async (pieces: readonly Wanted[], how: 'add' | 'ensure'): Promise<Refused[]> => {
    const refused: Refused[] = [];
    // To know what is there already, somebody has to have looked.
    if (how === 'ensure' && !get().cart) show(await cartApi.read());
    for (const piece of pieces) {
      if (how === 'ensure' && holds(get().cart?.lines ?? [], piece)) continue;
      try {
        show(await cartApi.add(piece, 1));
      } catch (error) {
        // Sold out, or not for sale: the others can still go in.
        if (!isRefusal(error)) throw error;
        refused.push({ name: piece.name, reason: error.message });
      }
    }
    return refused;
  };

  const bring = async (again: boolean) => {
    try {
      const { cart, landed, notes, left } = await moveBasket(again);
      show(cart);
      set({ basket: left, failure: notes.join(' ') || null, ...(landed.length > 0 && { landed }) });
    } catch (error) {
      // What had not gone in yet is still in the basket, and goes in next time.
      set({ failure: messageOf(error), basket: basket.read() });
    }
  };
  const load = async () => {
    await useAuth.getState().load();
    if (!useAuth.getState().account) return showBasket();
    await bring(false);
  };
  const loadOnce = () => (loading ??= load().finally(() => (loading = null)));

  if (typeof window !== 'undefined') {
    // Somebody else's cart must not stay on the screen.
    whenAccountChanges((id) => {
      if (!id) {
        set({ landed: [] });
        return showBasket();
      }
      const wasOpen = get().guest || get().cart;
      set({ cart: null, guest: false });
      if (wasOpen) void loadOnce();
    });
    basket.watch(() => set({ basket: basket.read() }));
  }

  const addToBasket = (pieces: readonly Wanted[], how: 'add' | 'ensure') => {
    const { items, refused } = fillBasket(pieces, how);
    showBasket(items);
    return refused;
  };

  return {
    cart: null,
    guest: false,
    basket: [],
    busy: null,
    failure: null,
    landed: [],
    load: loadOnce,
    add: async (pieces, how = 'add') => {
      set({ busy: 'all', failure: null });
      try {
        // Asked once is enough here. A shop that is asleep should not hold up the button.
        if (useAuth.getState().account === undefined) await useAuth.getState().load();
        return useAuth.getState().account ? await putIn(pieces, how) : addToBasket(pieces, how);
      } catch (error) {
        // The session ran out under their hands. Nothing they picked is lost over that.
        if (error instanceof ApiFailure && error.status === 401) return addToBasket(pieces, how);
        set({ failure: messageOf(error) });
        return null;
      } finally {
        set({ busy: null });
      }
    },
    setQuantity: async (line, quantity) => {
      if (get().guest) return showBasket(basket.write(withQuantity(basket.read(), lineIn(line), quantity)));
      set({ busy: line.id, failure: null });
      try {
        show(await (quantity > 0 ? cartApi.change(line.id, quantity) : cartApi.remove(line.id)));
      } catch (error) {
        // Whatever the shop has is the truth. Show that instead of what was asked for.
        await loadOnce();
        set({ failure: messageOf(error) });
      } finally {
        set({ busy: null });
      }
    },
    retry: async () => {
      set({ busy: 'all', failure: null });
      await bring(true);
      set({ busy: null });
    },
    forget: (piece) => set({ basket: basket.write(withQuantity(basket.read(), piece, 0)) }),
  };
});

/** The cart, read the first time somebody asks. For a guest it is their basket, at the prices the shop shows. */
export function useCart(): CartState {
  const state = useCartStore();
  const { cart, guest, basket: items, load } = state;
  const { version } = catalog;
  useEffect(() => {
    if (!cart && !guest) void load();
  }, [cart, guest, load]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the version stands for everything the shop lists
  const own = useMemo(() => (guest ? basketCart(items, catalog.listed) : null), [guest, items, version]);
  return { ...state, cart: guest ? own : cart };
}
