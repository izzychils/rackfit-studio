/**
 * What a struggling device gives up, in order. Each step costs the picture as
 * little as it can, and leaving 3D altogether is the very last one.
 */
export type Concession = 'full-resolution' | 'sharpness' | 'wind' | 'shadows' | '3d';

const LADDER: readonly Concession[] = ['full-resolution', 'sharpness', 'wind', 'shadows'];
/** Below this, motion looks broken rather than merely slow. */
const SLOW_FPS = 25;
/** Below this with everything already given up, the list is the kinder view. */
const HOPELESS_FPS = 8;

export interface Quality {
  given: number;
}

export const createQuality = (): Quality => ({ given: 0 });

/** Decides what to drop after a spell of measured frames, if anything. */
export function reconsider(quality: Quality, fps: number): Concession | null {
  if (fps >= SLOW_FPS) return null;
  const next = LADDER[quality.given];
  if (next) {
    quality.given++;
    return next;
  }
  return fps < HOPELESS_FPS ? '3d' : null;
}
