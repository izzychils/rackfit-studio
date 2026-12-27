import { create } from 'zustand';
import type { Place } from '@/domain/catalog/kinds';
import type { Category } from '@/domain/catalog/schema';

interface Picker {
  /** What the shopper is browsing beside the mannequin. It lasts until they put something on. */
  looking: { from: string; category: Category; place: Place | null } | null;
  look: (from: string, category: Category, place?: Place | null) => void;
}

/** Shared, because the outfit list can open a kind of piece as well as the tabs. */
export const usePicker = create<Picker>()((set) => ({
  looking: null,
  look: (from, category, place = null) => set({ looking: { from, category, place } }),
}));

/** Accessories go on three different parts of the body, so they are worth telling apart. */
export const ACCESSORY_PLACES = ['head', 'eyes', 'hand'] as const satisfies readonly Place[];
export const ACCESSORY_LABEL: Record<(typeof ACCESSORY_PLACES)[number], string> = {
  head: 'Hats',
  eyes: 'Glasses',
  hand: 'Bags',
};

export const CATEGORY_OF: Record<Place, Category> = {
  upper: 'tops',
  lower: 'bottoms',
  whole: 'one-piece',
  outer: 'outerwear',
  feet: 'shoes',
  head: 'accessories',
  eyes: 'accessories',
  hand: 'accessories',
};
