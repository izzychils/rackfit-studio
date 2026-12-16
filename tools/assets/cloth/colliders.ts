import type { SdfGrid } from '../core/sdf.ts';

export interface Collider {
  distance: (x: number, y: number, z: number, vertex: number) => number;
  /** Push direction. Defaults to the gradient of `distance`. */
  normal?: (x: number, y: number, z: number) => readonly [number, number, number];
  friction: number;
  /** Largest push per step, so deep starts resolve without exploding. */
  maxPush: number;
}

export const gridCollider = (grid: SdfGrid, friction = 0.35): Collider => ({
  distance: (x, y, z) => grid.sample(x, y, z),
  friction,
  maxPush: 0.02,
});

/** Cross-fades two bodies so cloth can be carried from one to the other. */
export const blendCollider = (a: SdfGrid, b: SdfGrid, t: { value: number }, friction = 0.35): Collider => ({
  distance: (x, y, z) => a.sample(x, y, z) * (1 - t.value) + b.sample(x, y, z) * t.value,
  friction,
  maxPush: 0.02,
});

export const floor: Collider = { distance: (_x, y) => y, normal: () => [0, 1, 0], friction: 0.5, maxPush: 0.01 };
