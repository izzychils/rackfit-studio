import type { Collider } from './colliders.ts';
import { constraintsOf, type Constraints } from './constraints.ts';
import type { ClothModel } from './model.ts';
import { SelfCollision } from './self-collision.ts';

/**
 * Position-based cloth for offline draping. Nothing here ships to the browser:
 * the app loads the settled result as an ordinary GLB.
 *
 * It takes many short steps with few passes each. Stretch error falls with the
 * square of the step ("Small Steps in Physics Simulation", Macklin et al. 2019),
 * which keeps seams from being dragged through the body.
 */

const STEP = 1 / 300;
/** Steps between searches for cloth that might touch other cloth. */
const SEARCH_EVERY = 4;

export interface RunOptions {
  iterations?: number;
  damping?: number;
  gravity?: number;
  /** Friction of cloth on cloth. */
  drag?: number;
  onStep?: (i: number) => void;
}

export interface ClothOptions {
  /** Distance cloth keeps from itself, in metres. 0 turns the check off. */
  thickness: number;
}

export class Cloth {
  readonly model: ClothModel;
  readonly x: Float64Array;
  readonly #previous: Float64Array;
  readonly #velocity: Float64Array;
  readonly #weight: Float64Array;
  readonly #constraints: Constraints;
  readonly #self: SelfCollision | null;

  constructor(model: ClothModel, options: ClothOptions, shared?: Cloth) {
    this.model = model;
    this.x = model.position.slice();
    this.#previous = this.x.slice();
    this.#velocity = new Float64Array(this.x.length);
    this.#weight = new Float64Array(this.x.length / 3).fill(1);
    for (const p of model.pinned) this.#weight[p] = 0;
    // The same garment on a second body reuses everything that did not change.
    this.#constraints = shared ? shared.#constraints : constraintsOf(model);
    this.#self = shared ? shared.#self : options.thickness > 0 ? new SelfCollision(model, options.thickness) : null;
  }

  #stretch(reverse: boolean): void {
    const { x } = this;
    const w = this.#weight;
    const { a: ca, b: cb, rest, stiffness } = this.#constraints;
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
      const f = ((l - rest[c]!) / (l * ws)) * stiffness[c]!;
      x[a * 3]! -= dx * f * wa;
      x[a * 3 + 1]! -= dy * f * wa;
      x[a * 3 + 2]! -= dz * f * wa;
      x[b * 3]! += dx * f * wb;
      x[b * 3 + 1]! += dy * f * wb;
      x[b * 3 + 2]! += dz * f * wb;
    }
  }

  #hold(): void {
    const { x } = this;
    for (const h of this.model.holds) {
      const i = h.v * 3;
      const d = ((h.p[0] - x[i]!) * h.n[0] + (h.p[1] - x[i + 1]!) * h.n[1] + (h.p[2] - x[i + 2]!) * h.n[2]) * h.k;
      x[i]! += h.n[0] * d;
      x[i + 1]! += h.n[1] * d;
      x[i + 2]! += h.n[2] * d;
    }
  }

  #collide(c: Collider): void {
    const { x, model } = this;
    const prev = this.#previous;
    const e = 0.004;
    const n = x.length / 3;
    for (let i = 0; i < n; i++) {
      if (this.#weight[i] === 0) continue;
      const px = x[i * 3]!;
      const py = x[i * 3 + 1]!;
      const pz = x[i * 3 + 2]!;
      const d = c.distance(px, py, pz, i) - model.offset[i]!;
      if (d >= 0) continue;
      let gx: number;
      let gy: number;
      let gz: number;
      if (c.normal) [gx, gy, gz] = c.normal(px, py, pz);
      else {
        gx = c.distance(px + e, py, pz, i) - c.distance(px - e, py, pz, i);
        gy = c.distance(px, py + e, pz, i) - c.distance(px, py - e, pz, i);
        gz = c.distance(px, py, pz + e, i) - c.distance(px, py, pz - e, i);
      }
      const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      gx /= gl;
      gy /= gl;
      gz /= gl;
      const push = Math.min(-d, c.maxPush);
      // Coulomb-like: resist sliding along the surface.
      const mx = px + gx * push - prev[i * 3]!;
      const my = py + gy * push - prev[i * 3 + 1]!;
      const mz = pz + gz * push - prev[i * 3 + 2]!;
      const mn = mx * gx + my * gy + mz * gz;
      x[i * 3] = px + gx * push - (mx - mn * gx) * c.friction;
      x[i * 3 + 1] = py + gy * push - (my - mn * gy) * c.friction;
      x[i * 3 + 2] = pz + gz * push - (mz - mn * gz) * c.friction;
    }
  }

  run(steps: number, colliders: readonly Collider[], options: RunOptions = {}): void {
    const { iterations = 4, damping = 0.994, gravity = 7, drag = 0.12, onStep } = options;
    const { x } = this;
    const prev = this.#previous;
    const v = this.#velocity;
    const w = this.#weight;
    const n = x.length / 3;
    for (let step = 0; step < steps; step++) {
      onStep?.(step);
      prev.set(x);
      for (let i = 0; i < n; i++) {
        if (w[i] === 0) continue;
        v[i * 3 + 1]! -= gravity * STEP;
        for (let k = 0; k < 3; k++) x[i * 3 + k]! += v[i * 3 + k]! * STEP;
      }
      if (this.#self && step % SEARCH_EVERY === 0) this.#self.collect(x);
      for (let it = 0; it < iterations; it++) {
        this.#stretch((it & 1) === 1);
        this.#hold();
      }
      // Contacts get the last word in every step, and the body outranks cloth.
      this.#self?.solve(x, prev, w, drag);
      for (const c of colliders) this.#collide(c);
      for (let i = 0; i < x.length; i++) {
        const speed = ((x[i]! - prev[i]!) / STEP) * damping;
        v[i] = Math.max(-2.5, Math.min(2.5, speed));
      }
    }
  }

  /** Forget motion, e.g. after moving vertices by hand. */
  rest(): void {
    this.#velocity.fill(0);
    this.#previous.set(this.x);
  }
}
