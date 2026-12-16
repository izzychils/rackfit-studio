/**
 * Cloth that trails its hanger. When the hanger swings, the hem is pulled the
 * other way, overshoots, and settles. No three.js in here, so it can be tested.
 */
export interface Flutter {
  /** Sideways offset at the hem, in metres. */
  offset: number;
  speed: number;
}

/** Springiness and drag of a hanging garment. */
const RATE = 58;
const DRAG = 4.2;
/** Hem movement per radian per second of swing. */
const PULL = 1.35;
const MAX = 0.085;

export const createFlutter = (): Flutter => ({ offset: 0, speed: 0 });

/** Advances by `dt` seconds. Returns true while it is still visibly moving. */
export function stepFlutter(f: Flutter, swingSpeed: number, dt: number): boolean {
  let left = Math.min(dt, 0.1);
  while (left > 1e-6) {
    const h = Math.min(left, 1 / 120);
    left -= h;
    f.speed += (-RATE * f.offset - DRAG * f.speed - PULL * swingSpeed) * h;
    f.offset = Math.max(-MAX, Math.min(MAX, f.offset + f.speed * h));
  }
  return Math.abs(f.offset) > 0.0006 || Math.abs(f.speed) > 0.004;
}
