import { describe, expect, it } from 'vitest';
import { judgeFrame, toGrey } from '@/features/photo/frame-quality';
import { frame } from '@/features/three/framing';

const none = { top: 0, right: 0, bottom: 0, left: 0 };
const camera = { fov: 24 };

describe('camera framing', () => {
  const subject = { x: 0, y: 1, width: 1, height: 2 };
  const heightAt = (z: number) => 2 * z * Math.tan((12 * Math.PI) / 180);

  it('fits the subject whichever way the screen is shaped', () => {
    for (const size of [
      { width: 390, height: 844 },
      { width: 1600, height: 800 },
    ]) {
      const { z } = frame(camera, size, none, subject);
      expect(heightAt(z)).toBeGreaterThanOrEqual(subject.height - 1e-6);
      expect((heightAt(z) * size.width) / size.height).toBeGreaterThanOrEqual(subject.width - 1e-6);
    }
  });

  it('moves the subject out from under a panel', () => {
    const size = { width: 1200, height: 800 };
    // A panel on the right: the camera goes right, so the subject shifts left.
    expect(frame(camera, size, { ...none, right: 440 }, subject).x).toBeGreaterThan(0);
    // A panel at the bottom: the camera goes down, so the subject shifts up.
    expect(frame(camera, size, { ...none, bottom: 400 }, subject).y).toBeLessThan(1);
  });
});

describe('camera advice', () => {
  const flat = (value: number) => new Uint8Array(64).fill(value);

  it.each([
    ['dark', flat(20), null],
    ['bright', flat(240), null],
    ['moving', flat(120), flat(160)],
    ['good', flat(120), flat(122)],
  ] as const)('reports %s', (expected, now, before) => {
    expect(judgeFrame(now, before)).toBe(expected);
  });

  it('weighs colours the way eyes do', () => {
    expect([...toGrey(new Uint8ClampedArray([0, 255, 0, 255, 0, 0, 255, 255]))]).toEqual([149, 29]);
  });
});
