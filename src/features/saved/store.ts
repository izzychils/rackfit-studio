import { useEffect } from 'react';
import { z } from 'zod';
import { create } from 'zustand';
import { catalog } from '@/content';
import type { Selection, SelectionIds } from '@/domain/catalog/catalog';
import { storedValue } from '@/lib/storage';

export interface SavedPiece extends SelectionIds {
  savedAt: string;
}

const schema = z.array(z.object({ productId: z.string(), colorId: z.string(), sizeId: z.string(), savedAt: z.string() }));
/** On this device only. Nothing about the shopper's body is kept. */
const stored = storedValue<SavedPiece[]>('rackfit.saved', schema, []);

/** One entry per piece and colour. Saving another size replaces the size. */
const same = (a: SelectionIds, b: SelectionIds) => a.productId === b.productId && a.colorId === b.colorId;

interface SavedState {
  pieces: readonly SavedPiece[];
  ready: boolean;
  load: () => void;
  toggle: (ids: SelectionIds) => void;
  remove: (ids: SelectionIds) => void;
  clear: () => void;
}

export const useSavedStore = create<SavedState>()((set, get) => {
  const keep = (pieces: SavedPiece[]) => {
    stored.write(pieces);
    set({ pieces });
  };
  return {
    pieces: [],
    ready: false,
    load: () => {
      // A product may have left the catalogue since it was saved.
      if (!get().ready) set({ ready: true, pieces: stored.read().filter((p) => catalog.find(p.productId)) });
    },
    toggle: (ids) => {
      const { pieces } = get();
      const known = pieces.find((p) => same(p, ids));
      const rest = pieces.filter((p) => !same(p, ids));
      keep(known?.sizeId === ids.sizeId ? rest : [{ ...ids, savedAt: new Date().toISOString() }, ...rest]);
    },
    remove: (ids) => keep(get().pieces.filter((p) => !same(p, ids))),
    clear: () => keep([]),
  };
});

/** Saved pieces as catalogue objects, newest first. */
export function useSavedPieces(): { pieces: Selection[]; ready: boolean } {
  const { pieces, ready, load } = useSavedStore();
  useEffect(load, [load]);
  return { ready, pieces: pieces.map((p) => catalog.resolve(p)).filter((s): s is Selection => s !== undefined) };
}

export const isSaved = (pieces: readonly SavedPiece[], ids: SelectionIds): boolean =>
  pieces.some((p) => same(p, ids) && p.sizeId === ids.sizeId);
