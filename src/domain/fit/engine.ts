import type { EaseBand, Product, Provenance, SizeSpec } from '../catalog/schema.ts';
import { FIT_POINT_INFO, FIT_POINTS, formatLength, type BodyMeasurements, type FitPoint, type Unit } from '../measurements.ts';
import { headlineFor } from './words.ts';

/** Bumped whenever the rules change, so a saved comparison can say which it used. */
export const FIT_SPEC_VERSION = 2;

export type PointVerdict = 'tight' | 'close' | 'as-intended' | 'roomy' | 'unknown';

export interface PointResult {
  point: FitPoint;
  critical: boolean;
  verdict: PointVerdict;
  /** Absent when either side is missing. */
  bodyCm?: number;
  garmentCm?: number;
  easeCm?: number;
  band?: EaseBand;
}

export type OverallVerdict = 'too-small' | 'close' | 'as-intended' | 'oversized' | 'unknown';

export interface FitResult {
  sizeId: string;
  sizeLabel: string;
  overall: OverallVerdict;
  /** The one thing that matters most about this size, in everyday words. */
  headline: string;
  points: PointResult[];
  /** Critical points with no usable data. Any entry here blocks an overall label. */
  unknownCritical: FitPoint[];
  provenance: Provenance;
  specVersion: number;
}

/** How far cloth goes past its own size before it is simply too small, as a share of the body. */
const GIVE = { none: 0, low: 0.01, high: 0.05 } as const;

function judge(ease: number, band: EaseBand, give: number): PointVerdict {
  // A dropped armhole or a cropped leg can be negative on purpose, so the
  // band's own minimum wins when it is already below what the cloth gives.
  if (ease < Math.min(-give, band.min)) return 'tight';
  if (ease < band.min) return 'close';
  return ease <= band.max ? 'as-intended' : 'roomy';
}

/** Compares one size with one body. Pure, and silent about anything it cannot know. */
export function evaluateFit(product: Product, size: SizeSpec, body: BodyMeasurements): FitResult {
  const points: PointResult[] = [];
  for (const point of FIT_POINTS) {
    const band = product.easeBands[point];
    if (!band) continue;
    const bodyCm = body[point];
    const garmentCm = size.garment[point];
    if (bodyCm === undefined || garmentCm === undefined) {
      points.push({
        point,
        critical: band.critical,
        verdict: 'unknown',
        band,
        ...(bodyCm !== undefined && { bodyCm }),
        ...(garmentCm !== undefined && { garmentCm }),
      });
      continue;
    }
    const easeCm = Math.round((garmentCm - bodyCm) * 10) / 10;
    // Cloth stretches around a body, not along it. When the seller says nothing about stretch, none is assumed.
    const give = FIT_POINT_INFO[point].kind === 'circumference' ? GIVE[product.stretch ?? 'none'] * bodyCm : 0;
    const verdict = judge(easeCm, band, give);
    points.push({
      point,
      critical: band.critical,
      verdict,
      bodyCm,
      garmentCm,
      easeCm,
      band,
    });
  }

  const critical = points.filter((p) => p.critical);
  const unknownCritical = critical.filter((p) => p.verdict === 'unknown').map((p) => p.point);
  const overall = summarise(critical, unknownCritical.length > 0);
  return {
    sizeId: size.id,
    sizeLabel: size.label,
    overall,
    headline: headlineFor(overall, critical),
    points,
    unknownCritical,
    provenance: size.provenance,
    specVersion: FIT_SPEC_VERSION,
  };
}

function summarise(critical: PointResult[], missing: boolean): OverallVerdict {
  if (critical.length === 0 || missing) return 'unknown';
  // The tightest critical point decides: cloth cannot borrow room from elsewhere.
  if (critical.some((p) => p.verdict === 'tight')) return 'too-small';
  if (critical.some((p) => p.verdict === 'close')) return 'close';
  return critical.some((p) => p.verdict === 'roomy') ? 'oversized' : 'as-intended';
}

const listOf = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export interface FitComparison {
  a: FitResult;
  b: FitResult;
  /** Garment B minus garment A at each shared point of measure, in cm. */
  differences: { label: string; deltaCm: number }[];
  /** One sentence on why the two look different. Null when they are identical. */
  why: (unit: Unit) => string | null;
}

const COMPARED = [
  ['chest', 'around the chest'],
  ['waist', 'around the waist'],
  ['hip', 'around the hip'],
  ['shoulder', 'across the shoulders'],
  ['length', 'in length'],
  ['sleeve', 'in the sleeve'],
  ['thigh', 'around the thigh'],
  ['hem', 'around the hem'],
] as const;

export function compareSizes(product: Product, a: SizeSpec, b: SizeSpec, body: BodyMeasurements): FitComparison {
  const differences = COMPARED.flatMap(([key, label]) => {
    const from = a.garment[key];
    const to = b.garment[key];
    if (from === undefined || to === undefined || from === to) return [];
    return [{ label, deltaCm: Math.round((to - from) * 10) / 10 }];
  });
  const top = differences
    .slice(0, 1)
    .concat(differences.filter((d) => d.label === 'in length' || d.label === 'around the thigh').slice(0, 1));
  const why = (unit: Unit) =>
    top.length === 0
      ? null
      : `${b.label} is ${listOf(top.map((d) => `${formatLength(Math.abs(d.deltaCm), unit)} ${d.deltaCm > 0 ? 'bigger' : 'smaller'} ${d.label}`))} than ${a.label}.`;
  return { a: evaluateFit(product, a, body), b: evaluateFit(product, b, body), differences, why };
}

export interface Suggestion {
  size: SizeSpec;
  result: FitResult;
  /** Whose numbers it rests on. Only `yours` is about the shopper's own body. */
  basis: 'yours' | 'partly' | 'mannequin';
  /** What they could still measure to make it more certain. */
  missing: FitPoint[];
}

/** How far a size is from how the piece was meant to sit. Too small is far worse than too big. */
function miss({ points }: FitResult): number {
  let total = 0;
  for (const { critical, easeCm, band, verdict } of points) {
    if (!critical || easeCm === undefined || !band) continue;
    if (verdict === 'tight') total += 100 + 10 * (band.min - easeCm);
    else if (verdict === 'close') total += 5 + 3 * (band.min - easeCm);
    else if (verdict === 'roomy') total += 2 * (easeCm - band.max);
    // Two sizes can both be right. The one nearer the middle of the range wins.
    else total += Math.abs(easeCm - (band.min + band.max) / 2) * 0.05;
  }
  return total;
}

/**
 * The size nearest to how the piece was meant to sit on this body. It always
 * says whose body that is, because a mannequin's numbers are only a guess at
 * the shopper's. Null when the seller gave too little to go on.
 */
export function suggestSize(
  product: Product,
  body: BodyMeasurements,
  isMeasured: (point: FitPoint) => boolean,
): Suggestion | null {
  const critical = FIT_POINTS.filter((p) => product.easeBands[p]?.critical);
  if (critical.length === 0) return null;
  let best: { size: SizeSpec; result: FitResult; miss: number } | undefined;
  for (const size of product.sizes) {
    if (!size.available) continue;
    const result = evaluateFit(product, size, body);
    if (result.overall === 'unknown') continue;
    const far = miss(result);
    if (!best || far < best.miss) best = { size, result, miss: far };
  }
  if (!best) return null;
  const missing = critical.filter((p) => !isMeasured(p));
  const basis = missing.length === 0 ? 'yours' : missing.length < critical.length ? 'partly' : 'mannequin';
  return { size: best.size, result: best.result, basis, missing };
}
