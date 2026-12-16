import type { PresetId } from '@/domain/avatar/profile';
import type { FitPoint } from '@/domain/measurements';

/**
 * Where each point of measure sits on the avatar, in metres. Kept next to the
 * scene because it is about placing a marker, not about measuring anyone.
 */
const MAN: Record<FitPoint, readonly [x: number, y: number]> = {
  shoulder: [0.17, 1.44],
  chest: [0.02, 1.29],
  waist: [0.02, 1.1],
  hip: [0.02, 0.92],
  thigh: [0.11, 0.7],
  inseam: [0.11, 0.3],
};

const WOMAN_SCALE = 0.944;

export function pinPosition(preset: PresetId, point: FitPoint): readonly [x: number, y: number] {
  const [x, y] = MAN[point];
  return preset === 'man' ? [x, y] : [x * 0.95, y * WOMAN_SCALE];
}

/** Screen positions of every pin, keyed "side:point". */
export type PinSpots = ReadonlyMap<string, { x: number; y: number }>;

// The scene works out positions every frame and the page moves its markers to
// match. Going through React state would re-render sixty times a second.
let listener: ((spots: PinSpots) => void) | null = null;

export const publishPins = (spots: PinSpots): void => listener?.(spots);

export function onPins(next: (spots: PinSpots) => void): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}
