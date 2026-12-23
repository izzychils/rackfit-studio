import { create } from 'zustand';

export type View = 'front' | 'side' | 'back';

const ANGLE: Record<View, number> = { front: 0, side: Math.PI / 2, back: Math.PI };

interface Turntable {
  /** Target angle in radians. The scene eases towards it. */
  angle: number;
  /** Whether a shoe or a hat is seen from close by, or with everything else that is worn. */
  close: boolean;
  setClose: (close: boolean) => void;
  /** Buttons and dragging do the same thing, so nobody has to drag. */
  show: (view: View) => void;
  turnBy: (radians: number) => void;
  /** Lands on the nearest of the given views after a drag. */
  settle: (views: readonly View[]) => void;
  /** Where a new room starts. Shoes say more from three-quarters on. */
  reset: (angle?: number) => void;
}

const TURN = Math.PI * 2;
/** The equivalent of `goal` closest to `from`, so it never spins the long way. */
const nearest = (from: number, goal: number) => goal + Math.round((from - goal) / TURN) * TURN;

export const useTurntable = create<Turntable>()((set) => ({
  angle: 0,
  close: true,
  setClose: (close) => set({ close }),
  show: (view) => set((s) => ({ angle: nearest(s.angle, ANGLE[view]) })),
  turnBy: (radians) => set((s) => ({ angle: s.angle + radians })),
  settle: (views) =>
    set((s) => {
      const options = views.map((v) => nearest(s.angle, ANGLE[v]));
      return {
        angle: options.reduce((best, a) => (Math.abs(a - s.angle) < Math.abs(best - s.angle) ? a : best), options[0] ?? s.angle),
      };
    }),
  reset: (angle = 0) => set({ angle }),
}));

/** The named view an angle is showing, for button state and announcements. */
export function viewAt(angle: number): View {
  const a = ((angle % TURN) + TURN) % TURN;
  if (a < Math.PI / 4 || a > TURN - Math.PI / 4) return 'front';
  return Math.abs(a - Math.PI) < Math.PI / 4 ? 'back' : 'side';
}
