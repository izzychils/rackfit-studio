/** Circumference of an ellipse (Ramanujan). */
export const ellipseLength = (a: number, b: number): number => {
  const h = ((a - b) / (a + b)) ** 2;
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
};

/** Depth that gives an ellipse of half-width `a` the circumference asked for. */
export function depthFor(a: number, circumference: number): number {
  let lo = a * 0.02;
  let hi = circumference;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (ellipseLength(a, mid) < circumference) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Repeatable noise in [-1, 1], so folds start somewhere natural every time. */
export function jitter(seed: number): number {
  const s = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
