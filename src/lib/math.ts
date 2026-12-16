export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Exponential approach that behaves the same at 30 and 120 frames a second. */
export function approach(current: number, target: number, rate: number, dt: number): number {
  const next = target + (current - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < 0.0004 ? target : next;
}
