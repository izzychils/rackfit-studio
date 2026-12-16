import { describe, expect, it } from 'vitest';
import { catalog } from '@/content';
import { bodyMeasurements, defaultProfile, isMeasured, setDimension } from '@/domain/avatar/profile';
import type { SizeSpec } from '@/domain/catalog/schema';
import { compareSizes, evaluateFit, recommendSize } from '@/domain/fit/engine';

const bomber = catalog.find('halo-bomber')!;
const size = (id: string): SizeSpec => bomber.sizes.find((s) => s.id === id)!;
const man = bodyMeasurements(defaultProfile('man'));
const point = (sizeId: string, name: string, body = man) =>
  evaluateFit(bomber, size(sizeId), body).points.find((p) => p.point === name)!;

describe('evaluateFit', () => {
  // The three worked examples in the PRD's size logic table, on a 98 cm chest.
  it.each([
    ['s', -4, 'tight'],
    ['m', 10, 'as-intended'],
    ['xxl', 34, 'roomy'],
  ] as const)('gives %s %i cm of chest ease', (id, ease, verdict) => {
    expect(point(id, 'chest')).toMatchObject({ easeCm: ease, verdict });
  });

  it('lets the tightest critical point decide the overall verdict', () => {
    expect(evaluateFit(bomber, size('s'), man).overall).toBe('too-small');
    expect(evaluateFit(bomber, size('m'), man).overall).toBe('as-intended');
    expect(evaluateFit(bomber, size('xxl'), man).overall).toBe('oversized');
  });

  it('gives no overall label when a critical body measurement is missing', () => {
    const { chest: _chest, ...withoutChest } = man;
    const result = evaluateFit(bomber, size('m'), withoutChest);
    expect(result.overall).toBe('unknown');
    expect(result.unknownCritical).toEqual(['chest']);
    expect(result.headline).toBe('Not enough measurements to compare');
  });

  it('gives no overall label when a critical garment measurement is missing', () => {
    const { chest: _chest, ...garment } = size('m').garment;
    expect(evaluateFit(bomber, { ...size('m'), garment }, man).overall).toBe('unknown');
  });

  it('treats a close fit as close, not as tight', () => {
    // 102 cm chest in an M: 6 cm of room, where the cut intends 8 to 14.
    expect(point('m', 'chest', { ...man, chest: 102 }).verdict).toBe('close');
  });

  it('names units in every reason it can compute', () => {
    for (const product of catalog.products)
      for (const s of product.sizes)
        for (const p of evaluateFit(product, s, man).points) {
          if (p.verdict !== 'unknown' && p.point !== 'inseam') expect(p.reason, `${product.id} ${s.id} ${p.point}`).toMatch(/cm/);
        }
  });
});

describe('compareSizes', () => {
  it('explains the difference from garment measurements', () => {
    const result = compareSizes(bomber, size('m'), size('xxl'), man);
    expect(result.why).toBe('XXL is cut 24 cm larger around the chest and 10 cm larger in length than M.');
  });

  it('has nothing to explain when both sizes are the same', () => {
    expect(compareSizes(bomber, size('m'), size('m'), man).why).toBeNull();
  });
});

describe('recommendSize', () => {
  it('never recommends from a preset or a slider', () => {
    const profile = setDimension(defaultProfile('man'), 'chest', 99, 'slider');
    const result = recommendSize(bomber, bodyMeasurements(profile), (p) => isMeasured(profile, p));
    expect(result).toEqual({ size: null, missing: ['shoulder', 'chest', 'waist'] });
  });

  it('recommends once every critical point was measured', () => {
    let profile = defaultProfile('man');
    for (const [k, v] of [
      ['chest', 98],
      ['waist', 84],
      ['shoulder', 45],
    ] as const)
      profile = setDimension(profile, k, v, 'measured');
    const result = recommendSize(bomber, bodyMeasurements(profile), (p) => isMeasured(profile, p));
    expect(result.size?.id).toBe('m');
  });

  it('says so when no size suits every point', () => {
    const result = recommendSize(bomber, { chest: 98, waist: 84, shoulder: 60 }, () => true);
    expect(result).toEqual({ size: null, missing: [] });
  });
});
