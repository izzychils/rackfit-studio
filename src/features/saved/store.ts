import { useEffect } from 'react';
import { z } from 'zod';
import { create } from 'zustand';
import { catalog } from '@/content';
import type { Selection, SelectionIds } from '@/domain/catalog/catalog';
import { savedPieceSchema } from '@/domain/shop/account';
import { listIn } from '@/domain/wire';
import { useAuth, whenAccountChanges } from '@/features/auth/store';
import { messageOf } from '@/lib/api';
import { nothing, shop } from '@/lib/shop-api';
import { storedValue } from '@/lib/storage';

/**
 * Saved pieces live in the account. Without one they wait in this browser, and
 * signing in moves them over.
 */

const idsSchema = z.object({ productId: z.string(), colorId: z.string(), sizeId: z.string() });
const waiting = storedValue<SelectionIds[]>('rackfit.saved', z.array(idsSchema), []);

const listSchema = listIn(savedPieceSchema);
const toWire = (p: SelectionIds) => ({ product_id: p.productId, colour_id: p.colorId, size_id: p.sizeId });
const at = (p: SelectionIds) => `/me/saved/${encodeURIComponent(p.productId)}/${encodeURIComponent(p.colorId)}`;

/** One entry per piece and colour. Saving another size replaces the size. */
const same = (a: SelectionIds, b: SelectionIds) => a.productId === b.productId && a.colorId === b.colorId;

interface SavedState {
  pieces: readonly SelectionIds[];
  ready: boolean;
  /** True while they are in the account, and not only in this browser. */
  kept: boolean;
  problem: string | null;
  load: () => Promise<void>;
  toggle: (ids: SelectionIds) => void;
  clear: () => void;
}

export const useSavedStore = create<SavedState>()((set, get) => {
  /** Shows a change at once, and puts it back if the shop does not take it. */
  const change = async (pieces: SelectionIds[], work: () => Promise<SelectionIds[]>) => {
    const before = get().pieces;
    set({ pieces, problem: null });
    if (!get().kept) return waiting.write(pieces);
    try {
      set({ pieces: await work() });
    } catch (error) {
      set({ pieces: before, problem: messageOf(error) });
    }
  };
  const fetchAll = async () => {
    const mine = waiting.read();
    if (mine.length === 0) return shop('/me/saved', listSchema);
    const all = await shop('/me/saved/sync', listSchema, { method: 'POST', body: { items: mine.map(toWire) }, repeatable: true });
    waiting.clear();
    return all;
  };
  let loading: Promise<void> | null = null;
  const load = async () => {
    await useAuth.getState().load();
    if (!useAuth.getState().account) return set({ ready: true, kept: false, pieces: waiting.read() });
    try {
      set({ pieces: await fetchAll(), kept: true, problem: null });
    } catch (error) {
      set({ pieces: waiting.read(), kept: false, problem: messageOf(error) });
    }
    set({ ready: true });
  };
  const loadOnce = () => (loading ??= load().finally(() => (loading = null)));
  if (typeof window !== 'undefined')
    whenAccountChanges(() => {
      if (get().ready) void loadOnce();
    });

  return {
    pieces: [],
    ready: false,
    kept: false,
    problem: null,
    load: () => (get().ready ? Promise.resolve() : loadOnce()),
    toggle: (ids) => {
      const { pieces } = get();
      const rest = pieces.filter((p) => !same(p, ids));
      if (pieces.find((p) => same(p, ids))?.sizeId === ids.sizeId)
        void change(rest, () => shop(at(ids), listSchema, { method: 'DELETE' }));
      else
        void change([ids, ...rest], () => shop('/me/saved', listSchema, { method: 'POST', body: toWire(ids), repeatable: true }));
    },
    clear: () =>
      void change([], async () => {
        await shop('/me/saved', nothing, { method: 'DELETE' });
        return [];
      }),
  };
});

/** Saved pieces as catalogue objects. One may have left the shop since it was saved. */
export function useSavedPieces(): { pieces: Selection[]; ready: boolean } {
  const { pieces, ready, load } = useSavedStore();
  useEffect(() => void load(), [load]);
  return { ready, pieces: pieces.map((p) => catalog.pick(p)).filter((s): s is Selection => s !== undefined) };
}

export const isSaved = (pieces: readonly SelectionIds[], ids: SelectionIds): boolean =>
  pieces.some((p) => same(p, ids) && p.sizeId === ids.sizeId);
