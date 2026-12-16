import { describe, expect, it } from 'vitest';
import { PRESET_IDS, PRESETS } from '@/domain/avatar/profile';
import { makeBody, perimeterAt, restDims } from '../../tools/assets/lib/body';

/** The avatar is only honest if its tape measurements match its labels. */
describe('avatar circumferences', () => {
  const cases = PRESET_IDS.flatMap((preset) => {
    const { range, defaults } = PRESETS[preset];
    const largest = { chest: range.chest[1], waist: range.waist[1], hip: range.hip[1], shoulder: range.shoulder[1] };
    return [
      { preset, name: 'smallest', dims: restDims(preset) },
      { preset, name: 'default', dims: defaults },
      { preset, name: 'largest', dims: largest },
    ];
  });

  it.each(cases)('$preset, $name body measures what it says', ({ preset, dims }) => {
    const body = makeBody(preset, dims);
    const { y } = body.skeleton;
    expect(perimeterAt(body.torso, y.chest) * 100).toBeCloseTo(dims.chest, 0);
    expect(perimeterAt(body.torso, y.waist) * 100).toBeCloseTo(dims.waist, 0);
  });

  it.each(cases)('$preset, $name body has the inseam it is labelled with', ({ preset, dims }) => {
    const body = makeBody(preset, dims);
    let crotch = body.skeleton.y.waist;
    while (body.sdf(0, crotch, -0.01) < 0) crotch -= 0.001;
    expect(Math.abs(crotch * 100 - PRESETS[preset].fixed.inseam)).toBeLessThan(1.5);
  });
});
