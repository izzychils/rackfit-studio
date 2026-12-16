import { describe, expect, it } from 'vitest';
import { createQuality, reconsider } from '@/three/scene/quality';

describe('what a slow device gives up', () => {
  it('gives up nothing while motion is smooth', () => {
    const q = createQuality();
    expect([60, 40, 26].map((fps) => reconsider(q, fps))).toEqual([null, null, null]);
  });

  it('drops one thing at a time and keeps 3D for anyone it still serves', () => {
    const q = createQuality();
    const steps = Array.from({ length: 6 }, () => reconsider(q, 14));
    expect(steps).toEqual(['full-resolution', 'sharpness', 'wind', 'shadows', null, null]);
  });

  it('leaves 3D only when nothing else is left to give', () => {
    const q = createQuality();
    expect(Array.from({ length: 5 }, () => reconsider(q, 4)).at(-1)).toBe('3d');
  });
});
