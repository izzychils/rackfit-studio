import { create } from 'zustand';
import type { Place } from '@/domain/catalog/kinds';
import { guessView, NO_NUDGE, stanceFor, type Nudge, type Stance, type View } from './place';

export type Target = Place | 'all';

interface Overlay {
  /** The photo this belongs to. Another photo starts over. */
  photo: string | null;
  view: View;
  stance: Stance;
  nudges: Partial<Record<Place, Nudge>>;
  /** What a drag or a slider moves. */
  target: Target;
}

interface Actions {
  begin: (photo: string, aspect: number, heightCm: number) => void;
  setView: (view: View, aspect: number, heightCm: number) => void;
  pick: (target: Target) => void;
  move: (dx: number, dy: number) => void;
  /** Makes the target larger or smaller by a factor. */
  grow: (by: number) => void;
  turn: (angle: number) => void;
  hide: (hidden: boolean) => void;
  reset: () => void;
}

const REST: Stance = { x: 0.5, top: 0.1, perCm: 0.0125 };

/** Where the shopper has put the clothes. It outlives a change of piece, so nothing is lined up twice. */
export const useOverlay = create<Overlay & Actions>()((set, get) => {
  const nudge = (change: (n: Nudge) => Partial<Nudge>) => {
    const { target, nudges } = get();
    if (target === 'all') return;
    const before = nudges[target] ?? NO_NUDGE;
    set({ nudges: { ...nudges, [target]: { ...before, ...change(before) } } });
  };
  const start = (view: View, aspect: number, heightCm: number) => ({
    view,
    stance: stanceFor(view, aspect, heightCm),
    nudges: {},
    target: 'all' as const,
  });
  return {
    photo: null,
    view: 'half',
    stance: REST,
    nudges: {},
    target: 'all',

    begin: (photo, aspect, heightCm) => {
      if (get().photo !== photo) set({ photo, ...start(guessView(aspect), aspect, heightCm) });
    },
    setView: (view, aspect, heightCm) => set(start(view, aspect, heightCm)),
    pick: (target) => set({ target }),
    move: (dx, dy) => {
      const { target, stance } = get();
      if (target === 'all') set({ stance: { ...stance, x: stance.x + dx, top: stance.top + dy } });
      else nudge((n) => ({ x: n.x + dx, y: n.y + dy }));
    },
    grow: (by) => {
      const { target, stance } = get();
      if (target === 'all') set({ stance: { ...stance, perCm: Math.min(0.05, Math.max(0.001, stance.perCm * by)) } });
      else nudge((n) => ({ scale: Math.min(3, Math.max(0.3, n.scale * by)) }));
    },
    turn: (angle) => nudge(() => ({ angle })),
    hide: (hidden) => nudge(() => ({ hidden })),
    reset: () => nudge(() => NO_NUDGE),
  };
});
