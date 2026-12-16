import { edgesOf, quadsOf, type ClothModel } from './model.ts';

/**
 * Keeps cloth from passing through cloth. Points are found with a spatial
 * hash, and any two that are not close neighbours along the fabric are held
 * one thickness apart. Without this a sleeve folds straight through itself,
 * which on screen looks exactly like a tear.
 */
export class SelfCollision {
  readonly #thickness: number;
  readonly #near: Set<number>;
  readonly #count: number;
  readonly #size: number;
  readonly #head: Int32Array;
  readonly #next: Int32Array;
  #pairs = new Int32Array(4096);
  #length = 0;

  constructor(model: ClothModel, thickness: number, rings = 3) {
    this.#thickness = thickness;
    this.#count = model.position.length / 3;
    this.#size = 1 << Math.ceil(Math.log2(this.#count * 2));
    this.#head = new Int32Array(this.#size);
    this.#next = new Int32Array(this.#count);
    this.#near = this.#family(model, rings);
  }

  /** Every pair joined by at most `rings` edges. They touch by nature. */
  #family(model: ClothModel, rings: number): Set<number> {
    const n = this.#count;
    const list: number[][] = Array.from({ length: n }, () => []);
    for (const { a, b } of edgesOf(quadsOf(model.panels), n)) {
      list[a]!.push(b);
      list[b]!.push(a);
    }
    const out = new Set<number>();
    const stamp = new Int32Array(n).fill(-1);
    for (let v = 0; v < n; v++) {
      let front = [v];
      stamp[v] = v;
      for (let r = 0; r < rings; r++) {
        const next: number[] = [];
        for (const a of front)
          for (const b of list[a]!) {
            if (stamp[b] === v) continue;
            stamp[b] = v;
            next.push(b);
            if (b > v) out.add(v * n + b);
          }
        front = next;
      }
    }
    return out;
  }

  #hash(x: number, y: number, z: number): number {
    return ((x * 92837111) ^ (y * 689287499) ^ (z * 283923481)) & (this.#size - 1);
  }

  /** Finds pairs that could touch within the next few steps. */
  collect(x: Float64Array): void {
    const cell = this.#thickness * 1.5;
    const reach = cell * cell;
    const n = this.#count;
    this.#head.fill(-1);
    for (let i = 0; i < n; i++) {
      const h = this.#hash(Math.floor(x[i * 3]! / cell), Math.floor(x[i * 3 + 1]! / cell), Math.floor(x[i * 3 + 2]! / cell));
      this.#next[i] = this.#head[h]!;
      this.#head[h] = i;
    }
    this.#length = 0;
    for (let i = 0; i < n; i++) {
      const px = x[i * 3]!;
      const py = x[i * 3 + 1]!;
      const pz = x[i * 3 + 2]!;
      const cx = Math.floor(px / cell);
      const cy = Math.floor(py / cell);
      const cz = Math.floor(pz / cell);
      for (let dz = -1; dz <= 1; dz++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            for (let j = this.#head[this.#hash(cx + dx, cy + dy, cz + dz)]!; j !== -1; j = this.#next[j]!) {
              if (j <= i) continue;
              const ex = x[j * 3]! - px;
              const ey = x[j * 3 + 1]! - py;
              const ez = x[j * 3 + 2]! - pz;
              if (ex * ex + ey * ey + ez * ez > reach || this.#near.has(i * n + j)) continue;
              if (this.#length + 2 > this.#pairs.length) {
                const bigger = new Int32Array(this.#pairs.length * 2);
                bigger.set(this.#pairs);
                this.#pairs = bigger;
              }
              this.#pairs[this.#length++] = i;
              this.#pairs[this.#length++] = j;
            }
    }
  }

  solve(x: Float64Array, previous: Float64Array, weight: Float64Array, friction: number): void {
    const h = this.#thickness;
    const pairs = this.#pairs;
    for (let k = 0; k < this.#length; k += 2) {
      const a = pairs[k]! * 3;
      const b = pairs[k + 1]! * 3;
      const wa = weight[pairs[k]!]!;
      const wb = weight[pairs[k + 1]!]!;
      if (wa + wb === 0) continue;
      const dx = x[a]! - x[b]!;
      const dy = x[a + 1]! - x[b + 1]!;
      const dz = x[a + 2]! - x[b + 2]!;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= h * h || d2 < 1e-12) continue;
      const d = Math.sqrt(d2);
      const push = ((h - d) / d / (wa + wb)) * 0.8;
      for (let c = 0; c < 3; c++) {
        const delta = (c === 0 ? dx : c === 1 ? dy : dz) * push;
        x[a + c]! += delta * wa;
        x[b + c]! -= delta * wb;
      }
      // Layers drag on each other a little, so folds settle instead of sliding.
      for (let c = 0; c < 3; c++) {
        const va = x[a + c]! - previous[a + c]!;
        const vb = x[b + c]! - previous[b + c]!;
        const mean = (va + vb) / 2;
        x[a + c]! += (mean - va) * friction * wa;
        x[b + c]! += (mean - vb) * friction * wb;
      }
    }
  }
}
