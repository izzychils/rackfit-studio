import type { SdfGrid, Vec3 } from './sdf.ts';

/**
 * Position-based cloth for offline draping. Nothing here ships to the browser:
 * the app loads the settled result as an ordinary GLB.
 */

/**
 * A structured patch of cloth. Vertices on a seam are shared with the
 * neighbouring panel, which is what sews the garment together.
 */
export interface Panel {
  id: string;
  nu: number;
  nv: number;
  /** Cloth vertex index per grid point, row by row. */
  grid: Int32Array;
  /** Flat pattern coordinates in metres, x/y per grid point. */
  flat: Float64Array;
  /** +1 when u×v faces away from the wearer, -1 when it faces in. */
  facing: 1 | -1;
  /** Material slot per row of cells. */
  material: (row: number, col: number) => string;
  /** Scales the rest length along u per row, or along v per column: ribbing. */
  gatherU?: (row: number) => number;
  gatherV?: (col: number) => number;
  /** Rows that are allowed to fold sharply, such as a collar's roll line. */
  foldRows?: readonly number[];
  bend: number;
}

export interface ClothModel {
  position: Float64Array;
  /** Distance each vertex keeps from the body: stacks layers without self-collision. */
  offset: Float64Array;
  panels: Panel[];
  /** Front/back partners that must not pass through each other. */
  pairs: { a: number; b: number; gap: number }[];
  /** Vertices kept on a plane, e.g. a belted waistband or a cuff at the wrist. */
  holds: { v: number; p: Vec3; n: Vec3; k: number }[];
  pinned: number[];
}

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

export class Cloth {
  readonly model: ClothModel;
  readonly x: Float64Array;
  readonly #prev: Float64Array;
  readonly #v: Float64Array;
  readonly #w: Float64Array;
  readonly #ca: Int32Array;
  readonly #cb: Int32Array;
  readonly #rest: Float64Array;
  readonly #stiff: Float64Array;

  constructor(model: ClothModel) {
    this.model = model;
    this.x = model.position.slice();
    this.#prev = this.x.slice();
    this.#v = new Float64Array(this.x.length);
    this.#w = new Float64Array(this.x.length / 3).fill(1);
    for (const p of model.pinned) this.#w[p] = 0;

    const seen = new Set<number>();
    const list: [number, number, number, number][] = [];
    const n = this.x.length / 3;
    const add = (a: number, b: number, rest: number, stiffness: number, kind: number) => {
      if (a === b) return;
      const key = (Math.min(a, b) * n + Math.max(a, b)) * 3 + kind;
      if (seen.has(key)) return;
      seen.add(key);
      list.push([a, b, rest, stiffness]);
    };
    for (const p of model.panels) {
      const at = (i: number, j: number) => p.grid[j * p.nu + i]!;
      const len = (i0: number, j0: number, i1: number, j1: number) => {
        const a = (j0 * p.nu + i0) * 2;
        const b = (j1 * p.nu + i1) * 2;
        const gu = p.gatherU ? (p.gatherU(j0) + p.gatherU(j1)) / 2 : 1;
        const gv = p.gatherV ? (p.gatherV(i0) + p.gatherV(i1)) / 2 : 1;
        return Math.hypot((p.flat[a]! - p.flat[b]!) * gu, (p.flat[a + 1]! - p.flat[b + 1]!) * gv);
      };
      for (let j = 0; j < p.nv; j++)
        for (let i = 0; i < p.nu; i++) {
          if (i + 1 < p.nu) add(at(i, j), at(i + 1, j), len(i, j, i + 1, j), 1, 0);
          if (j + 1 < p.nv) add(at(i, j), at(i, j + 1), len(i, j, i, j + 1), 1, 0);
          if (i + 1 < p.nu && j + 1 < p.nv) {
            add(at(i, j), at(i + 1, j + 1), len(i, j, i + 1, j + 1), 0.45, 1);
            add(at(i + 1, j), at(i, j + 1), len(i + 1, j, i, j + 1), 0.45, 1);
          }
          if (i + 2 < p.nu) add(at(i, j), at(i + 2, j), len(i, j, i + 2, j), p.bend, 2);
          if (j + 2 < p.nv && !p.foldRows?.includes(j + 1)) add(at(i, j), at(i, j + 2), len(i, j, i, j + 2), p.bend, 2);
        }
    }
    this.#ca = Int32Array.from(list, (c) => c[0]);
    this.#cb = Int32Array.from(list, (c) => c[1]);
    this.#rest = Float64Array.from(list, (c) => c[2]);
    this.#stiff = Float64Array.from(list, (c) => c[3]);
  }

  #solve(reverse: boolean): void {
    const { x } = this;
    const w = this.#w;
    const ca = this.#ca;
    const cb = this.#cb;
    const rest = this.#rest;
    const stiff = this.#stiff;
    const m = ca.length;
    for (let k = 0; k < m; k++) {
      const c = reverse ? m - 1 - k : k;
      const a = ca[c]!;
      const b = cb[c]!;
      const wa = w[a]!;
      const wb = w[b]!;
      const ws = wa + wb;
      if (ws === 0) continue;
      const dx = x[a * 3]! - x[b * 3]!;
      const dy = x[a * 3 + 1]! - x[b * 3 + 1]!;
      const dz = x[a * 3 + 2]! - x[b * 3 + 2]!;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l < 1e-9) continue;
      const f = ((l - rest[c]!) / (l * ws)) * stiff[c]!;
      x[a * 3]! -= dx * f * wa;
      x[a * 3 + 1]! -= dy * f * wa;
      x[a * 3 + 2]! -= dz * f * wa;
      x[b * 3]! += dx * f * wb;
      x[b * 3 + 1]! += dy * f * wb;
      x[b * 3 + 2]! += dz * f * wb;
    }
  }

  run(
    steps: number,
    colliders: readonly Collider[],
    opts: { iterations?: number; damping?: number; gravity?: number; onStep?: (i: number) => void } = {},
  ): void {
    const { iterations = 4, damping = 0.994, gravity = 7, onStep } = opts;
    // Many short steps with few iterations: stretch error falls with dt², which
    // keeps the shoulder seams from being dragged through the body.
    const dt = 1 / 300;
    const { x, model } = this;
    const prev = this.#prev;
    const v = this.#v;
    const w = this.#w;
    const n = x.length / 3;
    const e = 0.004;
    for (let step = 0; step < steps; step++) {
      onStep?.(step);
      prev.set(x);
      for (let i = 0; i < n; i++) {
        if (w[i] === 0) continue;
        v[i * 3 + 1]! -= gravity * dt;
        for (let k = 0; k < 3; k++) x[i * 3 + k]! += v[i * 3 + k]! * dt;
      }
      for (let it = 0; it < iterations; it++) {
        this.#solve((it & 1) === 1);
        for (const p of model.pairs) {
          const d = x[p.a * 3 + 2]! - x[p.b * 3 + 2]!;
          if (d < p.gap) {
            const push = (p.gap - d) / 2;
            if (w[p.a]! > 0) x[p.a * 3 + 2]! += push;
            if (w[p.b]! > 0) x[p.b * 3 + 2]! -= push;
          }
        }
        for (const h of model.holds) {
          const i = h.v * 3;
          const d = ((h.p[0] - x[i]!) * h.n[0] + (h.p[1] - x[i + 1]!) * h.n[1] + (h.p[2] - x[i + 2]!) * h.n[2]) * h.k;
          x[i]! += h.n[0] * d;
          x[i + 1]! += h.n[1] * d;
          x[i + 2]! += h.n[2] * d;
        }
        // Contacts get the last word in every step.
        if (it !== iterations - 1) continue;
        for (const c of colliders)
          for (let i = 0; i < n; i++) {
            if (w[i] === 0) continue;
            const px = x[i * 3]!;
            const py = x[i * 3 + 1]!;
            const pz = x[i * 3 + 2]!;
            const d = c.distance(px, py, pz, i) - model.offset[i]!;
            if (d >= 0) continue;
            let [gx, gy, gz] = c.normal?.(px, py, pz) ?? [
              c.distance(px + e, py, pz, i) - c.distance(px - e, py, pz, i),
              c.distance(px, py + e, pz, i) - c.distance(px, py - e, pz, i),
              c.distance(px, py, pz + e, i) - c.distance(px, py, pz - e, i),
            ];
            const gl = Math.hypot(gx, gy, gz) || 1;
            gx /= gl;
            gy /= gl;
            gz /= gl;
            const push = Math.min(-d, c.maxPush);
            x[i * 3] = px + gx * push;
            x[i * 3 + 1] = py + gy * push;
            x[i * 3 + 2] = pz + gz * push;
            // Coulomb-like: resist sliding along the surface.
            const mx = x[i * 3]! - prev[i * 3]!;
            const my = x[i * 3 + 1]! - prev[i * 3 + 1]!;
            const mz = x[i * 3 + 2]! - prev[i * 3 + 2]!;
            const mn = mx * gx + my * gy + mz * gz;
            x[i * 3]! -= (mx - mn * gx) * c.friction;
            x[i * 3 + 1]! -= (my - mn * gy) * c.friction;
            x[i * 3 + 2]! -= (mz - mn * gz) * c.friction;
          }
      }
      for (let i = 0; i < x.length; i++) {
        const vel = ((x[i]! - prev[i]!) / dt) * damping;
        v[i] = Math.max(-3, Math.min(3, vel));
      }
    }
  }

  /** Forget motion, e.g. after teleporting vertices with a warp. */
  rest(): void {
    this.#v.fill(0);
    this.#prev.set(this.x);
  }
}
