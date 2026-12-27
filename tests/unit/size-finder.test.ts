import { describe, expect, it } from 'vitest';
import { assets } from '@/content/manifest';
import { bodyMeasurements, isInAuthoredRange, MORPHS } from '@/domain/avatar/profile';
import { goesAround } from '@/domain/catalog/assets';
import { evaluateFit } from '@/domain/fit/engine';
import { glanceAt, nearest } from '@/domain/fit/glance';
import { bodyFor, CHEST_MAX, CHEST_MIN, JACKET, outfitFor } from '@/features/landing/size-finder/body';
import { formatLength as length } from '@/domain/measurements';
import { explain, headline } from '@/features/landing/size-finder/words';

const chests = Array.from({ length: CHEST_MAX - CHEST_MIN + 1 }, (_, i) => CHEST_MIN + i);
const sizesAt = (chest: number) => glanceAt(JACKET, 'chest', chest);
const bestAt = (chest: number) => nearest(sizesAt(chest), JACKET, 'chest')!;

describe('the size finder', () => {
  it('names the size that suits a chest', () => {
    expect(sizesAt(98).map((s) => [s.label, s.glance])).toEqual([
      ['S', 'too-small'],
      ['M', 'right'],
      ['L', 'loose'],
      ['XL', 'oversized'],
      ['XXL', 'oversized'],
    ]);
    expect(bestAt(98)).toMatchObject({ label: 'M', roomCm: 10 });
    expect(bestAt(114)).toMatchObject({ label: 'XL', roomCm: 10 });
  });

  it('never calls a jacket wearable when the cloth only just meets', () => {
    expect(sizesAt(94)[0]).toMatchObject({ label: 'S', roomCm: 0, glance: 'too-small' });
  });

  it.each(chests)('puts its best size on a dressed mannequin at %i cm', (chest) => {
    const profile = bodyFor(chest);
    for (const m of MORPHS) expect(isInAuthoredRange('man', m, profile.dimensions[m])).toBe(true);
    const best = bestAt(chest);
    expect(goesAround(assets, JACKET, best.sizeId, profile)).toBe(true);
    // The jacket, a tee under it, jeans and shoes.
    expect(outfitFor(profile, best.sizeId)).toHaveLength(4);
  });

  it('stretches exactly the sizes it calls too small', () => {
    for (const chest of chests)
      for (const size of sizesAt(chest))
        expect([chest, size.label, goesAround(assets, JACKET, size.sizeId, bodyFor(chest))]).toEqual([
          chest,
          size.label,
          size.glance !== 'too-small',
        ]);
  });

  it('agrees with the full report in the studio', () => {
    for (const chest of chests) {
      const best = bestAt(chest);
      if (best.glance !== 'right') continue;
      const size = JACKET.sizes.find((s) => s.id === best.sizeId)!;
      expect([chest, evaluateFit(JACKET, size, bodyMeasurements(bodyFor(chest))).overall]).toEqual([chest, 'as-intended']);
    }
  });

  it('says it in plain words, in either unit', () => {
    const [small, medium] = sizesAt(98);
    expect(headline(medium!)).toBe('M is just right');
    expect(explain(medium!, 'cm')).toBe('It leaves 10 cm of room, which is how this jacket is meant to sit.');
    expect(explain(small!, 'cm')).toBe('It is 4 cm smaller than you, so it will not close.');
    expect(length(98, 'in')).toBe('38.5 in');
  });
});
