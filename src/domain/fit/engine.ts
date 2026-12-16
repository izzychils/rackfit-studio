import type { EaseBand, Product, Provenance, SizeSpec } from '../catalog/schema.ts';
import { FIT_POINT_INFO, FIT_POINTS, formatCm, formatDelta, type BodyMeasurements, type FitPoint } from '../measurements.ts';

/** Bumped whenever the rules change, so a saved comparison can say which it used. */
export const FIT_SPEC_VERSION = 1;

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
  /** A full sentence, in plain words, with units. */
  reason: string;
}

export type OverallVerdict = 'too-small' | 'close' | 'as-intended' | 'oversized' | 'unknown';

export interface FitResult {
  sizeId: string;
  sizeLabel: string;
  overall: OverallVerdict;
  headline: string;
  points: PointResult[];
  /** Critical points with no usable data. Any entry here blocks an overall label. */
  unknownCritical: FitPoint[];
  provenance: Provenance;
  specVersion: number;
}

/** Below this, a garment without stretch would have to compress the body. */
const PHYSICAL_MIN_EASE = 0;

function judge(ease: number, band: EaseBand): PointVerdict {
  // A dropped armhole or a cropped leg can be negative on purpose, so the
  // band's own minimum wins when it is already below zero.
  if (ease < Math.min(PHYSICAL_MIN_EASE, band.min)) return 'tight';
  if (ease < band.min) return 'close';
  return ease <= band.max ? 'as-intended' : 'roomy';
}

const isLength = (p: FitPoint) => FIT_POINT_INFO[p].kind === 'length';

function describe(point: FitPoint, verdict: PointVerdict, ease: number, band: EaseBand): string {
  const where = FIT_POINT_INFO[point].label.toLowerCase();
  const range = `${band.min} to ${band.max} cm`;
  if (point === 'inseam') {
    if (verdict === 'tight' || verdict === 'close')
      return `The hem sits ${formatCm(Math.abs(ease))} off the floor, higher than this cut intends.`;
    return verdict === 'roomy'
      ? `${formatCm(ease)} longer than the leg, so it will stack on the shoe.`
      : ease < 0
        ? `The hem sits ${formatCm(Math.abs(ease))} off the floor, as intended.`
        : 'The hem reaches the floor, as intended.';
  }
  switch (verdict) {
    case 'tight':
      return isLength(point)
        ? `The garment is ${formatCm(Math.abs(ease))} narrower than the body at the ${where}.`
        : `Snug at the ${where}. The garment is ${formatCm(Math.abs(ease))} smaller than the body.`;
    case 'close':
      return `Closer at the ${where} than this cut intends. It has ${formatCm(ease)} of room, designed for ${range}.`;
    case 'as-intended':
      return `${formatDelta(ease)} at the ${where}, inside the ${range} this cut is designed for.`;
    case 'roomy':
      return `Extra room at the ${where}. ${formatCm(ease)}, where this cut is designed for ${range}.`;
    case 'unknown':
      return `No ${where} measurement, so this point cannot be compared.`;
  }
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
        reason: describe(point, 'unknown', 0, band),
      });
      continue;
    }
    const easeCm = Math.round((garmentCm - bodyCm) * 10) / 10;
    const verdict = judge(easeCm, band);
    points.push({
      point,
      critical: band.critical,
      verdict,
      bodyCm,
      garmentCm,
      easeCm,
      band,
      reason: describe(point, verdict, easeCm, band),
    });
  }

  const critical = points.filter((p) => p.critical);
  const unknownCritical = critical.filter((p) => p.verdict === 'unknown').map((p) => p.point);
  const overall = summarise(critical, unknownCritical.length > 0);
  return {
    sizeId: size.id,
    sizeLabel: size.label,
    overall,
    headline: headline(overall, critical),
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

function headline(overall: OverallVerdict, critical: PointResult[]): string {
  const names = (verdict: PointVerdict) =>
    listOf(critical.filter((p) => p.verdict === verdict).map((p) => FIT_POINT_INFO[p.point].label.toLowerCase()));
  switch (overall) {
    case 'too-small':
      return `Likely too tight at the ${names('tight')}`;
    case 'close':
      return `Closer at the ${names('close')} than intended`;
    case 'as-intended':
      return 'Sits the way this cut is meant to';
    case 'oversized':
      return `Extra room at the ${names('roomy')}`;
    case 'unknown':
      return 'Not enough measurements to compare';
  }
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export interface FitComparison {
  a: FitResult;
  b: FitResult;
  /** Garment B minus garment A at each shared point of measure, in cm. */
  differences: { label: string; deltaCm: number }[];
  /** One sentence on why the two look different. Null when they are identical. */
  why: string | null;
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
  const why =
    top.length === 0
      ? null
      : `${b.label} is cut ${listOf(top.map((d) => `${formatCm(Math.abs(d.deltaCm))} ${d.deltaCm > 0 ? 'larger' : 'smaller'} ${d.label}`))} than ${a.label}.`;
  return { a: evaluateFit(product, a, body), b: evaluateFit(product, b, body), differences, why };
}

/**
 * Names a size only when the shopper has measured every critical point. The
 * avatar's preset or slider values are never grounds for a recommendation.
 */
export function recommendSize(
  product: Product,
  body: BodyMeasurements,
  isMeasured: (point: FitPoint) => boolean,
): { size: SizeSpec; result: FitResult } | { size: null; missing: FitPoint[] } {
  const critical = FIT_POINTS.filter((p) => product.easeBands[p]?.critical);
  const missing = critical.filter((p) => !isMeasured(p));
  if (critical.length === 0 || missing.length > 0) return { size: null, missing };
  for (const size of product.sizes) {
    if (!size.available) continue;
    const result = evaluateFit(product, size, body);
    if (result.overall === 'as-intended') return { size, result };
  }
  return { size: null, missing: [] };
}
