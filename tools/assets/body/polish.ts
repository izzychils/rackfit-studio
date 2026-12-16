import { smoothstep } from '../core/sdf.ts';

type V3 = readonly [number, number, number];

/** Vertices that share an edge with each vertex. */
export function neighbours(face: ArrayLike<number>, vertices: number): number[][] {
  const near: Set<number>[] = Array.from({ length: vertices }, () => new Set());
  for (let f = 0; f < face.length; f += 4)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [face[f + k]!, face[f + ((k + 1) & 3)]!];
      near[a]!.add(b);
      near[b]!.add(a);
    }
  return near.map((s) => [...s]);
}

/**
 * Shop mannequins are sculpted smooth. This takes the skin detail out of the
 * chest and stomach and leaves the muscle and bone underneath.
 */
export function polish(position: Float64Array, near: readonly number[][], chest: readonly V3[]): void {
  const vertices = near.length;
  const weight = new Float32Array(vertices);

  // The navel is the sharpest dent on the centre line of the stomach.
  let navel: V3 = [0, 1.05, 0.1];
  let deepest = 0;
  for (let v = 0; v < vertices; v++) {
    const [x, y, z] = [position[v * 3]!, position[v * 3 + 1]!, position[v * 3 + 2]!];
    if (Math.abs(x) > 0.006 || z < 0 || y < chest[0]![1] - 0.36 || y > chest[0]![1] - 0.12) continue;
    const mean = near[v]!.reduce((s, n) => s + position[n * 3 + 2]!, 0) / near[v]!.length;
    if (mean - z > deepest) {
      deepest = mean - z;
      navel = [x, y, z];
    }
  }
  for (let v = 0; v < vertices; v++) {
    const at = (c: V3, r: number) =>
      1 - smoothstep(r * 0.55, r, Math.hypot(position[v * 3]! - c[0], position[v * 3 + 1]! - c[1], position[v * 3 + 2]! - c[2]));
    weight[v] = Math.max(at(chest[0]!, 0.052), at(chest[1]!, 0.052), at(navel, 0.045));
  }

  const relax = (amount: number, keep: (v: number) => number) => {
    const next = position.slice(0, vertices * 3);
    for (let v = 0; v < vertices; v++) {
      const w = keep(v) * amount;
      if (w === 0) continue;
      for (let k = 0; k < 3; k++) {
        const mean = near[v]!.reduce((s, n) => s + position[n * 3 + k]!, 0) / near[v]!.length;
        next[v * 3 + k]! += (mean - position[v * 3 + k]!) * w;
      }
    }
    position.set(next);
  };
  for (let i = 0; i < 60; i++) relax(0.6, (v) => weight[v]!);
}
