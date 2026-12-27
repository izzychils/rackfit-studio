import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { create } from 'zustand';
import { EMPTY_CART, variantKey, type Cart, type CartLine, type VariantIds } from '@/domain/shop/cart';
import { useAuth, whenAccountChanges } from '@/features/auth/store';
import { signInPath } from '@/features/auth/way-back';
import { ApiFailure, messageOf } from '@/lib/api';
import { cartApi } from './api';
import { waitingPieces, type Wanted } from './waiting';

/** A piece the shop would not put in the cart, and its reason. */
export interface Refused {
  name: string;
  reason: string;
}

interface CartState {
  /** Null until the shop has answered. Empty for somebody who is not signed in. */
  cart: Cart | null;
  /** The line being changed, or `all` while pieces go in. */
  busy: string | null;
  failure: string | null;
  /** What went in by itself after signing in, by variant. */
  landed: readonly string[];
  load: () => Promise<void>;
  /** Puts pieces in, one after another. Throws only when the shop did not answer at all. */
  add: (pieces: readonly Wanted[], how?: 'add' | 'ensure') => Promise<Refused[]>;
  setQuantity: (line: CartLine, quantity: number) => Promise<void>;
  show: (cart: Cart) => void;
}

const holds = (cart: Cart | null, piece: VariantIds) => cart?.lines.some((l) => variantKey(l) === variantKey(piece)) ?? false;

export const useCartStore = create<CartState>()((set, get) => {
  const show = (cart: Cart) => set({ cart, failure: null });
  let loading: Promise<void> | null = null;

  const putIn = async (pieces: readonly Wanted[], how: 'add' | 'ensure'): Promise<Refused[]> => {
    const refused: Refused[] = [];
    // To know what is there already, somebody has to have looked.
    if (how === 'ensure' && !get().cart) show(await cartApi.read());
    for (const piece of pieces) {
      if (how === 'ensure' && holds(get().cart, piece)) continue;
      try {
        show(await cartApi.add(piece, 1));
      } catch (error) {
        // Sold out, or not for sale: the others can still go in.
        if (!(error instanceof ApiFailure) || error.status !== 409) throw error;
        refused.push({ name: piece.name, reason: error.message });
      }
    }
    return refused;
  };

  const load = async () => {
    await useAuth.getState().load();
    if (!useAuth.getState().account) return show(EMPTY_CART);
    try {
      show(await cartApi.read());
      const wanted = waitingPieces.take();
      if (wanted.length === 0) return;
      const refused = await putIn(wanted, 'add');
      const lost = new Set(refused.map((r) => r.name));
      set({
        landed: wanted.filter((p) => !lost.has(p.name)).map(variantKey),
        failure: refused.map((r) => `${r.name} was left out. ${r.reason}`).join(' ') || null,
      });
    } catch (error) {
      set({ failure: messageOf(error) });
    }
  };
  const loadOnce = () => (loading ??= load().finally(() => (loading = null)));
  // Somebody else's cart must not stay on the screen.
  if (typeof window !== 'undefined')
    whenAccountChanges((id) => {
      if (!id) set({ cart: EMPTY_CART, failure: null, landed: [] });
      else if (get().cart) void loadOnce();
    });

  return {
    cart: null,
    busy: null,
    failure: null,
    landed: [],
    show,
    load: loadOnce,
    add: async (pieces, how = 'add') => {
      set({ busy: 'all', failure: null });
      try {
        return await putIn(pieces, how);
      } catch (error) {
        set({ failure: messageOf(error) });
        throw error;
      } finally {
        set({ busy: null });
      }
    },
    setQuantity: async (line, quantity) => {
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
  };
});

/** The cart, read from the shop the first time somebody asks. */
export function useCart(): CartState {
  const state = useCartStore();
  const { cart, load } = state;
  useEffect(() => {
    if (!cart) void load();
  }, [cart, load]);
  return state;
}

/**
 * Adds pieces, or remembers them and goes to sign in when nobody is. Resolves
 * to what was refused, or to null when the page is about to change or the shop
 * did not answer. The store has the message then.
 */
export function useAdd(): (pieces: readonly Wanted[], how?: 'add' | 'ensure') => Promise<Refused[] | null> {
  const router = useRouter();
  return async (pieces, how) => {
    const toSignIn = () => {
      waitingPieces.put(pieces);
      router.push(signInPath());
      return null;
    };
    await useAuth.getState().load();
    if (!useAuth.getState().account) return toSignIn();
    try {
      return await useCartStore.getState().add(pieces, how);
    } catch (error) {
      return error instanceof ApiFailure && error.status === 401 ? toSignIn() : null;
    }
  };
}
