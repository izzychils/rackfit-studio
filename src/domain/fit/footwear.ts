import type { Product, SizeSpec } from '../catalog/schema.ts';

export const FOOT_LENGTH_MM = { min: 200, max: 320 } as const;

export type FootwearGuidance =
  | { kind: 'match'; size: SizeSpec; spareMm: number }
  | { kind: 'outside-range'; nearest: SizeSpec; differenceMm: number }
  | { kind: 'no-chart' };

/**
 * Looks a measured foot length up in this brand's own chart. EU labels are not
 * a formula and do not carry across brands, so nothing here converts between
 * them, and nothing here accepts a length guessed from a photo.
 */
export function footwearGuidance(product: Product, footLengthMm: number): FootwearGuidance {
  const chart = product.sizes
    .filter((s): s is SizeSpec & { footLengthMm: number } => s.footLengthMm !== undefined)
    .sort((a, b) => a.footLengthMm - b.footLengthMm);
  const first = chart[0];
  const last = chart[chart.length - 1];
  if (!first || !last) return { kind: 'no-chart' };

  const step = chart.length > 1 ? (last.footLengthMm - first.footLengthMm) / (chart.length - 1) : 7;
  if (footLengthMm < first.footLengthMm - step) {
    return { kind: 'outside-range', nearest: first, differenceMm: Math.round(first.footLengthMm - footLengthMm) };
  }
  // The smallest size cut for a foot at least this long.
  const size = chart.find((s) => s.footLengthMm >= footLengthMm);
  if (!size) return { kind: 'outside-range', nearest: last, differenceMm: Math.round(last.footLengthMm - footLengthMm) };
  return { kind: 'match', size, spareMm: Math.round(size.footLengthMm - footLengthMm) };
}
