import { describe, expect, it } from 'vitest';
import { createRail, drag, goTo, grab, release, step } from '@/features/rack/scene/motion';

const run = (rail: ReturnType<typeof createRail>, seconds: number, fps = 60) => {
  let moving = true;
  for (let t = 0; t < seconds && moving; t += 1 / fps) moving = step(rail, 1 / fps);
  return moving;
};

describe('rail motion', () => {
  it('settles on a piece and then stops asking for frames', () => {
    const rail = createRail(8);
    goTo(rail, 5);
    expect(run(rail, 12)).toBe(false);
    expect(rail.offset).toBeCloseTo(5, 2);
  });

  it('swings the hangers against the direction of travel', () => {
    const rail = createRail(4);
    grab(rail);
    for (let i = 0; i < 8; i++) {
      drag(rail, 0.12, 1 / 60);
      step(rail, 1 / 60);
    }
    expect(Math.abs(rail.swing[1]!)).toBeGreaterThan(0.05);
    release(rail);
    run(rail, 12);
    expect(Math.abs(rail.swing[1]!)).toBeLessThan(0.01);
  });

  it.each([
    ['start', -20, 0],
    ['end', 20, 7],
  ])('comes back after being thrown past the %s', (_name, delta, index) => {
    const rail = createRail(8, 3);
    grab(rail);
    for (let i = 0; i < 20; i++) drag(rail, delta / 20, 1 / 60);
    release(rail);
    run(rail, 12);
    expect(rail.offset).toBeCloseTo(index, 2);
  });

  it('stays stable when frames are very slow', () => {
    const rail = createRail(8);
    grab(rail);
    drag(rail, 3, 0.25);
    release(rail);
    for (let i = 0; i < 80; i++) step(rail, 0.25);
    expect(rail.swing.every((a) => Math.abs(a) < 0.7)).toBe(true);
    expect(Number.isInteger(Math.round(rail.offset * 100) / 100)).toBe(true);
  });

  it('jumps without swinging when motion is reduced', () => {
    const rail = createRail(8);
    goTo(rail, 6);
    expect(step(rail, 1 / 60, true)).toBe(false);
    expect(rail.offset).toBe(6);
    expect(rail.swing.every((a) => a === 0)).toBe(true);
  });
});
