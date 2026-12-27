import { describe, expect, it } from 'vitest';
import { defaultProfile, setDimension } from '@/domain/avatar/profile';
import { fromWire, isKept, toWire } from '@/features/studio/kept-body';

describe('measurements in an account', () => {
  const body = setDimension(defaultProfile('woman'), 'chest', 98, 'measured');

  it('come back as they were saved', () => {
    const wire = toWire(body, 'in');
    expect(wire).toMatchObject({ preset: 'woman', chest: 98, measured: ['chest'], unit: 'in' });
    expect(wire.volume).toBeGreaterThanOrEqual(0);
    expect(wire.volume).toBeLessThanOrEqual(100);
    const back = fromWire(wire);
    expect(back.unit).toBe('in');
    expect(back.profile).toMatchObject({ presetId: 'woman', dimensions: body.dimensions, measured: ['chest'] });
  });

  it('are only called measured when they were', () => {
    expect(fromWire({ ...toWire(body, 'cm'), measured: ['chest', 'nose'], skin_tone: 'no-such-tone' }).profile.measured).toEqual([
      'chest',
    ]);
  });

  it('can tell whether there is anything new to save', () => {
    const kept = { profile: body, unit: 'cm' as const };
    expect(isKept(kept, body, 'cm')).toBe(true);
    expect(isKept(kept, setDimension(body, 'waist', 80, 'slider'), 'cm')).toBe(false);
    expect([isKept(null, body, 'cm'), isKept(undefined, body, 'cm')]).toEqual([false, false]);
  });
});
