import { create } from 'zustand';

interface Dressed {
  /** Whether the mannequin has its clothes on yet. */
  dressed: boolean;
  /** How many mannequins are waiting for a piece, still in the last one or not here yet. */
  waiting: number;
}

/** The scene sets it, the page reads it. */
export const useDressed = create<Dressed>()(() => ({ dressed: false, waiting: 0 }));
