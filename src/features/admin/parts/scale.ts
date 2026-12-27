/** A round number at or above the tallest day, that splits into whole halves. */
export function ceilingFor(most: number): number {
  if (most <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(most));
  const rounded = [1, 2, 4, 5, 10].map((m) => m * step).find((n) => n >= most)!;
  return rounded % 2 === 0 ? rounded : rounded + 1;
}
