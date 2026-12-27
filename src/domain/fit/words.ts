import { formatLength, type FitPoint, type Unit } from '../measurements.ts';
import type { OverallVerdict, PointResult } from './engine.ts';

/**
 * How a fit is put into words. Nobody should have to know what "ease" is. It is
 * always "may" and "should": numbers on a chart cannot promise how cloth feels.
 */

const AT: Record<FitPoint, string> = {
  shoulder: 'across your shoulders',
  chest: 'at your chest',
  waist: 'at your waist',
  hip: 'at your hips',
  thigh: 'at your thighs',
  inseam: 'in the leg',
};
const AROUND: Record<FitPoint, string> = {
  ...AT,
  chest: 'around the chest',
  waist: 'around the waist',
  hip: 'around the hips',
  thigh: 'around the thighs',
};

/** The short answer, for a size button. */
export const VERDICT_LABEL: Record<OverallVerdict, string> = {
  'too-small': 'May not fit',
  close: 'Snug',
  'as-intended': 'Should fit',
  oversized: 'Roomy',
  unknown: 'No size chart',
};

/** Past the intended room by this much, a piece is not just roomy any more. */
const VERY_LOOSE_AFTER = 8;

const over = ({ easeCm = 0, band }: PointResult) => easeCm - (band?.max ?? 0);
const short = ({ easeCm = 0, band }: PointResult) => (band?.min ?? 0) - easeCm;
const most = (points: PointResult[], by: (p: PointResult) => number) =>
  points.reduce<PointResult | undefined>((a, b) => (a && by(a) >= by(b) ? a : b), undefined);

/** One line about the place that decides it. */
export function headlineFor(overall: OverallVerdict, points: PointResult[]): string {
  const worst = (verdict: PointResult['verdict'], by: (p: PointResult) => number) =>
    most(
      points.filter((p) => p.verdict === verdict),
      by,
    )!;
  switch (overall) {
    case 'too-small':
      return `May be too small ${AT[worst('tight', short).point]}`;
    case 'close': {
      const at = worst('close', short);
      const tight = (at.easeCm ?? 0) < (at.band?.min ?? 0) / 2;
      return tight ? `May feel tight ${AT[at.point]}` : `Fits close ${AT[at.point].replace(/^at/, 'to')}`;
    }
    case 'as-intended':
      return 'Should fit the way it was made to';
    case 'oversized': {
      const at = worst('roomy', over);
      return `${over(at) > VERY_LOOSE_AFTER ? 'Very loose' : 'Roomy'} ${AROUND[at.point]}`;
    }
    case 'unknown':
      return 'We need the size chart to estimate fit';
  }
}

/** What one measurement means once the piece is on. */
export function explainPoint({ point, verdict, easeCm = 0 }: PointResult, unit: Unit): string {
  const room = formatLength(Math.abs(easeCm), unit);
  if (verdict === 'unknown') return 'The seller has not given this measurement, so we cannot say.';
  if (point === 'inseam') {
    if (easeCm > 0) return `The leg is ${room} longer than yours, so it will gather at the shoe.`;
    if (easeCm === 0) return 'The leg ends right at the floor.';
    return verdict === 'as-intended'
      ? `The leg ends ${room} above the floor, which is how it is meant to look.`
      : `The leg ends ${room} above the floor. That is shorter than it is meant to be.`;
  }
  if (point === 'shoulder') {
    if (verdict === 'tight') return `The shoulders are ${room} narrower than yours, so it may pull when you move.`;
    if (verdict === 'roomy') return `The shoulders are ${room} wider than yours, so the seams will hang down your arms.`;
    if (easeCm < 0) return `The seams sit ${room} inside your shoulders, which is how this piece is cut.`;
    return verdict === 'close'
      ? 'The seams sit right on your shoulders. A little closer than planned.'
      : `The seams sit ${room} past your shoulders, which is how this piece is cut.`;
  }
  const at = AT[point];
  switch (verdict) {
    case 'tight':
      return `This size is ${room} smaller than you ${at}, so it may not go on.`;
    case 'close':
      if (easeCm < 0) return `It has to stretch ${room} ${at}, so you will feel it.`;
      return easeCm === 0
        ? `There is no spare room ${at}. You will feel it.`
        : `Only ${room} of spare room ${at}. You will feel it when you move.`;
    case 'as-intended':
      return easeCm < 0
        ? `It stretches ${room} ${at}, which this cloth is made to do.`
        : `${room} of spare room ${at}. That is how it is meant to sit.`;
    case 'roomy':
      return `${room} of spare room ${at}, so it will hang loose.`;
  }
}

/** The room at one point, short enough for a table. */
export function roomLabel({ verdict, easeCm }: PointResult, unit: Unit): string {
  if (easeCm === undefined || verdict === 'unknown') return 'No data';
  if (easeCm === 0) return 'No spare room';
  return `${formatLength(Math.abs(easeCm), unit)} ${easeCm >= 0 ? 'spare' : verdict === 'tight' ? 'too small' : 'of stretch'}`;
}
