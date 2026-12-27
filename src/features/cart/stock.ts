import { useEffect } from 'react';
import { create } from 'zustand';
import type { Selection } from '@/domain/catalog/catalog';
import { variantId } from '@/domain/shop/variant';
import { cartApi } from './api';

interface StockState {
  /** Only what is nearly or fully gone. Null until the shop has answered. */
  left: Readonly<Record<string, number>> | null;
  asked: number;
  refresh: () => Promise<void>;
}

const FRESH_MS = 60_000;

export const useStock = create<StockState>()((set) => ({
  left: null,
  asked: 0,
  refresh: async () => {
    set({ asked: Date.now() });
    try {
      set({ left: (await cartApi.stock()).left });
    } catch {
      // Shopping goes on without counts. The cart checks again before anyone pays.
    }
  },
}));

/** How many are left, by variant. An absent number means plenty. */
export function useStockLeft(): (selection: Selection) => number | undefined {
  const { left, refresh } = useStock();
  useEffect(() => {
    if (Date.now() - useStock.getState().asked > FRESH_MS) void refresh();
  }, [refresh]);
  return ({ product, colorway, size }) => left?.[variantId({ productId: product.id, colorId: colorway.id, sizeId: size.id })];
}
