import { create } from 'zustand';

export const ZOOMS = [1, 1.5, 2, 2.5] as const;

interface GuideSettings {
  grid: boolean;
  snap: boolean;
  rulers: boolean;
  zoom: number;
  /** The lines the piece being moved is sitting on right now, as shares of the area. */
  held: { x: number | null; y: number | null };
  toggle: (what: 'grid' | 'snap' | 'rulers') => void;
  zoomBy: (steps: 1 | -1) => void;
  hold: (x: number | null, y: number | null) => void;
}

/** How the drawing board helps. None of it is ever part of the artwork. */
export const useGuides = create<GuideSettings>()((set, get) => ({
  grid: true,
  snap: true,
  rulers: false,
  zoom: 1,
  held: { x: null, y: null },
  toggle: (what) => set((s) => ({ [what]: !s[what] })),
  zoomBy: (steps) =>
    set((s) => {
      const at = ZOOMS.indexOf(s.zoom as (typeof ZOOMS)[number]);
      return { zoom: ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at + steps))]! };
    }),
  hold: (x, y) => {
    const { held } = get();
    if (held.x !== x || held.y !== y) set({ held: { x, y } });
  },
}));
