import type { Product, Provenance, SizeSpec } from '../catalog/schema.ts';
import type { BodyMeasurements } from '../measurements.ts';
import { evaluateFit } from './engine.ts';

/**
 * How far fit advice can be trusted. The sums are only as good as the size
 * chart they start from, so whoever reads the answer is told where the chart
 * came from, and when the answer hangs on a centimetre.
 */
export const SOURCE: Record<Provenance, { title: string; text: string }> = {
  measured: {
    title: 'Measured by the seller.',
    text: 'The numbers were taken from a finished piece.',
  },
  'sample-spec': {
    title: 'Not measured on a real piece.',
    text: 'The numbers are what it was drawn to. A finished one can differ, so take this as a guide and not a promise.',
  },
  estimated: {
    title: 'The seller’s estimate.',
    text: 'Nobody measured this piece, so take the answer loosely.',
  },
};

/** Said when the seller gave no stretch, because the sums then assume there is none. */
export const STRETCH_UNKNOWN = 'The seller has not said whether it stretches, so this counts on no stretch.';

/** The least certain source among the sizes. One estimate makes the whole chart an estimate. */
export function sourceOf(product: Product): Provenance {
  const has = (p: Provenance) => product.sizes.some((s) => s.provenance === p);
  return has('estimated') ? 'estimated' : has('sample-spec') ? 'sample-spec' : 'measured';
}

/** Small enough for a tape measure held a little differently. It is not a claim about how well anything is sewn. */
const SLIP_CM = 1;

const slipped = (size: SizeSpec, by: number): SizeSpec => ({
  ...size,
  garment: Object.fromEntries(Object.entries(size.garment).map(([point, cm]) => [point, cm + by])),
});

/** Whether a centimetre more or less of cloth would turn a "should fit" into something else, or the other way round. */
export function onTheLine(product: Product, size: SizeSpec, body: BodyMeasurements): boolean {
  const { overall } = evaluateFit(product, size, body);
  if (overall === 'unknown') return false;
  return [-SLIP_CM, SLIP_CM].some((by) => evaluateFit(product, slipped(size, by), body).overall !== overall);
}
