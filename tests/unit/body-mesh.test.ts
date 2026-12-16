import { describe, expect, it } from 'vitest';
import { PRESET_IDS, PRESETS } from '@/domain/avatar/profile';
import { makeBody, restDims } from '../../tools/assets/body';
import { girth } from '../../tools/assets/body/measure';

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

  it.each(cases)('$preset, $name body measures what it says', { timeout: 30_000 }, ({ preset, dims }) => {
    const body = makeBody(preset, dims);
    const { y } = body.skeleton;
    const around = (height: number) => girth(body.position, body.index, height, (v) => body.arm[v]! < 0.5) * 100;
    expect(around(y.chest)).toBeCloseTo(dims.chest, 0);
    expect(around(y.waist)).toBeCloseTo(dims.waist, 0);
    expect(around(y.hip)).toBeCloseTo(dims.hip, 0);
  });

  it.each(PRESET_IDS)('%s has the inseam it is labelled with', { timeout: 30_000 }, (preset) => {
    const { position } = makeBody(preset, restDims(preset));
    let crotch = Infinity;
    for (let i = 0; i < position.length; i += 3)
      if (Math.abs(position[i]!) < 0.004 && position[i + 1]! > 0.5) crotch = Math.min(crotch, position[i + 1]!);
    expect(Math.abs(crotch * 100 - PRESETS[preset].fixed.inseam)).toBeLessThan(2);
  });
});
