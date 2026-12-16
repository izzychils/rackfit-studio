import type { ClothModel } from './model.ts';

export interface Constraints {
  a: Int32Array;
  b: Int32Array;
  rest: Float64Array;
  stiffness: Float64Array;
}

/** Threads, diagonals and bends, with rest lengths read off the flat pattern. */
export function constraintsOf(model: ClothModel): Constraints {
  const seen = new Set<number>();
  const list: [number, number, number, number][] = [];
  const n = model.position.length / 3;
  const add = (a: number, b: number, rest: number, stiffness: number, kind: number) => {
    if (a === b) return;
    const key = (Math.min(a, b) * n + Math.max(a, b)) * 3 + kind;
    if (seen.has(key)) return;
    seen.add(key);
    list.push([a, b, rest, stiffness]);
  };
  for (const p of model.panels) {
    const at = (i: number, j: number) => p.grid[j * p.nu + i]!;
    const length = (i0: number, j0: number, i1: number, j1: number) => {
      const a = (j0 * p.nu + i0) * 2;
      const b = (j1 * p.nu + i1) * 2;
      const gu = p.gatherU ? (p.gatherU(j0) + p.gatherU(j1)) / 2 : 1;
      const gv = p.gatherV ? (p.gatherV(i0) + p.gatherV(i1)) / 2 : 1;
      return Math.hypot((p.flat[a]! - p.flat[b]!) * gu, (p.flat[a + 1]! - p.flat[b + 1]!) * gv);
    };
    for (let j = 0; j < p.nv; j++)
      for (let i = 0; i < p.nu; i++) {
        if (i + 1 < p.nu) add(at(i, j), at(i + 1, j), length(i, j, i + 1, j), 1, 0);
        if (j + 1 < p.nv) add(at(i, j), at(i, j + 1), length(i, j, i, j + 1), 1, 0);
        if (i + 1 < p.nu && j + 1 < p.nv) {
          add(at(i, j), at(i + 1, j + 1), length(i, j, i + 1, j + 1), 0.4, 1);
          add(at(i + 1, j), at(i, j + 1), length(i + 1, j, i, j + 1), 0.4, 1);
        }
        if (i + 2 < p.nu) add(at(i, j), at(i + 2, j), length(i, j, i + 2, j), p.bend, 2);
        if (j + 2 < p.nv) add(at(i, j), at(i, j + 2), length(i, j, i, j + 2), p.bend, 2);
      }
  }
  // Cloth also resists folding across a seam, or every seam becomes a crease.
  for (const [a, b, rest, stiffness] of acrossSeams(model)) add(a, b, rest, stiffness, 2);
  for (const { loop, rest } of model.tapes) for (let i = 0; i + 1 < loop.length; i++) add(loop[i]!, loop[i + 1]!, rest[i]!, 1, 0);

  return {
    a: Int32Array.from(list, (c) => c[0]),
    b: Int32Array.from(list, (c) => c[1]),
    rest: Float64Array.from(list, (c) => c[2]),
    stiffness: Float64Array.from(list, (c) => c[3]),
  };
}

function* acrossSeams(model: ClothModel): Generator<[number, number, number, number]> {
  // Inner neighbour of every boundary vertex, per panel edge.
  const inner = new Map<number, { v: number; d: number; bend: number; panel: string }[]>();
  for (const p of model.panels) {
    const note = (edge: number, next: number) => {
      const [e, q] = [p.grid[edge]!, p.grid[next]!];
      if (e === q) return;
      const d = Math.hypot(p.flat[edge * 2]! - p.flat[next * 2]!, p.flat[edge * 2 + 1]! - p.flat[next * 2 + 1]!);
      inner.set(e, [...(inner.get(e) ?? []), { v: q, d, bend: p.bend, panel: p.id }]);
    };
    for (let j = 0; j < p.nv; j++) {
      note(j * p.nu, j * p.nu + 1);
      note(j * p.nu + p.nu - 1, j * p.nu + p.nu - 2);
    }
    for (let i = 0; i < p.nu; i++) {
      note(i, p.nu + i);
      note((p.nv - 1) * p.nu + i, (p.nv - 2) * p.nu + i);
    }
  }
  for (const list of inner.values())
    for (let i = 0; i < list.length; i++)
      for (let k = i + 1; k < list.length; k++) {
        const [p, q] = [list[i]!, list[k]!];
        if (p.panel !== q.panel && p.v !== q.v) yield [p.v, q.v, (p.d + q.d) * 0.94, Math.min(p.bend, q.bend) * 0.7];
      }
}
