import { describe, expect, it } from 'vitest';
import { createFlutter, stepFlutter } from '@/features/rack/scene/flutter';

describe('cloth trailing its hanger', () => {
  it('pulls the other way from the swing, then settles', () => {
    const f = createFlutter();
    stepFlutter(f, 2, 0.1);
    expect(f.offset).toBeLessThan(-0.002);
    let seconds = 0;
    while (stepFlutter(f, 0, 1 / 60) && seconds < 10) seconds += 1 / 60;
    expect(seconds).toBeLessThan(5);
    expect(Math.abs(f.offset)).toBeLessThan(0.001);
  });

  it('stays within reach however hard it is shaken', () => {
    const f = createFlutter();
    for (let i = 0; i < 300; i++) stepFlutter(f, i % 20 < 10 ? 60 : -60, 1 / 30);
    expect(Math.abs(f.offset)).toBeLessThan(0.1);
  });
});
