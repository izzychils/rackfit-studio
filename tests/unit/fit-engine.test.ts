import { describe, expect, it } from 'vitest';
import { catalog } from '@/content';
import {
  applyVolume,
  bodyMeasurements,
  defaultProfile,
  isMeasured,
  setDimension,
  type AvatarProfile,
} from '@/domain/avatar/profile';
import type { Product, SizeSpec } from '@/domain/catalog/schema';
import { compareSizes, evaluateFit, suggestSize } from '@/domain/fit/engine';
import { onTheLine, sourceOf } from '@/domain/fit/trust';
import { explainPoint, roomLabel, VERDICT_LABEL } from '@/domain/fit/words';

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
    expect(result.headline).toBe('We need the size chart to estimate fit');
  });

  it('gives no overall label when a critical garment measurement is missing', () => {
    const { chest: _chest, ...garment } = size('m').garment;
    expect(evaluateFit(bomber, { ...size('m'), garment }, man).overall).toBe('unknown');
  });

  it('treats a close fit as close, not as tight', () => {
    // 102 cm chest in an M: 6 cm of room, where the cut intends 8 to 14.
    expect(point('m', 'chest', { ...man, chest: 102 }).verdict).toBe('close');
  });

  it('gets tighter as the body grows, on the very same garment', () => {
    const volumes = [0, 0.25, 0.5, 0.75, 1];
    const rooms = volumes.map((v) => {
      const body = bodyMeasurements(applyVolume(defaultProfile('man'), v));
      return point('m', 'chest', body).easeCm!;
    });
    expect(rooms).toEqual([...rooms].sort((a, b) => b - a));
    expect(rooms[0]).toBeGreaterThan(rooms[4]!);
    const largest = evaluateFit(bomber, size('m'), bodyMeasurements(applyVolume(defaultProfile('man'), 1)));
    expect(VERDICT_LABEL[largest.overall]).toBe('May not fit');
  });
});

describe('fit in plain words', () => {
  const chest = (cm: number) => evaluateFit(bomber, size('m'), { ...man, chest: cm });
  const tank = catalog.find('sable-tank')!;

  it.each([
    [116, 'May be too small at your chest'],
    [106, 'May feel tight at your chest'],
    [102, 'Fits close to your chest'],
    [98, 'Should fit the way it was made to'],
    [90, 'Roomy around the chest'],
  ])('names the one thing that decides it on a %i cm chest', (cm, headline) => {
    expect(chest(cm).headline).toBe(headline);
  });

  it('uses the unit it is asked for, and no jargon, for every piece and size', () => {
    for (const product of catalog.products)
      for (const s of product.sizes)
        for (const p of evaluateFit(product, s, man).points) {
          const text = `${explainPoint(p, 'in')} ${roomLabel(p, 'in')}`;
          expect(text, `${product.id} ${s.id} ${p.point}`).not.toMatch(/ease|band|intended|critical|undefined|NaN| cm\b/i);
          expect(roomLabel(p, 'cm')).not.toMatch(/ in\b/);
        }
  });

  it('knows that rib stretches and canvas does not', () => {
    const tight = { chest: 104, waist: 88, hip: 104 };
    const on = (product: Product) =>
      evaluateFit(
        product,
        product.sizes.find((s) => s.id === 'm')!,
        tight,
      );
    expect(on(tank)).toMatchObject({ overall: 'close', headline: 'May feel tight at your chest' });
    expect(on({ ...tank, stretch: 'none' }).overall).toBe('too-small');
    expect(on({ ...tank, stretch: null }).overall).toBe('too-small');
  });
});

describe('compareSizes', () => {
  it('explains the difference from garment measurements', () => {
    const result = compareSizes(bomber, size('m'), size('xxl'), man);
    expect(result.why('cm')).toBe('XXL is 24 cm bigger around the chest and 10 cm bigger in length than M.');
    expect(result.why('in')).toBe('XXL is 9.5 in bigger around the chest and 4 in bigger in length than M.');
  });

  it('has nothing to explain when both sizes are the same', () => {
    expect(compareSizes(bomber, size('m'), size('m'), man).why('cm')).toBeNull();
  });
});

describe('suggestSize', () => {
  const suggest = (profile: AvatarProfile) => suggestSize(bomber, bodyMeasurements(profile), (p) => isMeasured(profile, p));

  it('suggests from the mannequin too, and says that is what it did', () => {
    expect(suggest(defaultProfile('man'))).toMatchObject({
      size: { id: 'm' },
      basis: 'mannequin',
      missing: ['shoulder', 'chest', 'waist'],
    });
  });

  it('is only about the shopper once every point that matters was measured', () => {
    let profile = defaultProfile('man');
    profile = setDimension(profile, 'chest', 98, 'measured');
    expect(suggest(profile)).toMatchObject({ basis: 'partly', missing: ['shoulder', 'waist'] });
    profile = setDimension(setDimension(profile, 'waist', 84, 'measured'), 'shoulder', 45, 'measured');
    expect(suggest(profile)).toMatchObject({ size: { id: 'm' }, basis: 'yours', missing: [] });
  });

  it('goes up as the body does, and never leaves anyone without an answer', () => {
    const order = bomber.sizes.map((s) => s.id);
    const picks = [0, 0.3, 0.5, 0.7, 1].map((v) => order.indexOf(suggest(applyVolume(defaultProfile('man'), v))!.size.id));
    expect(picks).toEqual([...picks].sort((a, b) => a - b));
    const huge = suggestSize(bomber, { chest: 170, waist: 170, shoulder: 60 }, () => true)!;
    expect(huge.size.id).toBe('xxl');
    expect(huge.result.overall).toBe('too-small');
  });

  it('stays quiet when the seller gave no size chart', () => {
    const bare = { ...bomber, sizes: bomber.sizes.map((s) => ({ ...s, garment: {} })) };
    expect(suggestSize(bare, man, () => true)).toBeNull();
  });
});

describe('how far the advice can be trusted', () => {
  it('says when a centimetre would change the answer', () => {
    // The M has 10 cm of room at a 98 cm chest and is meant to have between 8 and 18.
    const at = (chest: number) => onTheLine(bomber, size('m'), { ...man, chest });
    const flips = [92, 94, 96, 98, 100, 102, 104].map(at);
    expect(flips).toContain(true);
    expect(flips).toContain(false);
    for (const chest of [92, 96, 100, 104]) {
      const verdict = (c: number) => evaluateFit(bomber, size('m'), { ...man, chest: c }).overall;
      // One centimetre less of body is one centimetre more of cloth, as long as the chest decides.
      if (verdict(chest - 1) !== verdict(chest)) expect(at(chest)).toBe(true);
    }
  });

  it('is not so jumpy that every size of every piece is called close', () => {
    const all = catalog.products.filter((p) => p.modes.includes('fit')).flatMap((p) => p.sizes.map((s) => onTheLine(p, s, man)));
    expect(all.filter(Boolean).length / all.length).toBeLessThan(0.45);
  });

  it('has nothing to call close without a chart', () => {
    expect(onTheLine(bomber, { ...size('m'), garment: {} }, man)).toBe(false);
  });

  it('goes by the least certain size, and never calls a sample measured', () => {
    expect(sourceOf(bomber)).toBe('sample-spec');
    const measured = { ...bomber, sizes: bomber.sizes.map((s) => ({ ...s, provenance: 'measured' as const })) };
    expect(sourceOf(measured)).toBe('measured');
    expect(sourceOf({ ...measured, sizes: [...measured.sizes, { ...size('m'), provenance: 'estimated' }] })).toBe('estimated');
    for (const p of catalog.products) expect(sourceOf(p), p.id).not.toBe('measured');
  });
});
