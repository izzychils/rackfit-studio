import { closestBarycentric } from './mesh-field.ts';

export interface SurfaceBinding {
  /** Three vertex indices and weights per bound point. */
  vertex: Uint32Array;
  weight: Float32Array;
  /** Reads any per-vertex attribute at the bound points. */
  sample: (values: ArrayLike<number>, size: number) => Float32Array;
}

/** Ties points to the nearest spot on a mesh, so they follow when it moves. */
export function bindToSurface(
  points: ArrayLike<number>,
  position: ArrayLike<number>,
  index: ArrayLike<number>,
  cell = 0.02,
): SurfaceBinding {
  const buckets = new Map<number, number[]>();
  const coord = (v: number) => Math.floor(v / cell) + 512;
  const key = (x: number, y: number, z: number) => x + y * 1024 + z * 1048576;
  for (let t = 0; t < index.length; t += 3) {
    const range = [0, 1, 2].map((k) => {
      const v = [0, 1, 2].map((c) => position[index[t + c]! * 3 + k]!);
      return [coord(Math.min(...v)), coord(Math.max(...v))] as const;
    });
    for (let z = range[2]![0]; z <= range[2]![1]; z++)
      for (let y = range[1]![0]; y <= range[1]![1]; y++)
        for (let x = range[0]![0]; x <= range[0]![1]; x++) {
          const k = key(x, y, z);
          const list = buckets.get(k);
          if (list) list.push(t);
          else buckets.set(k, [t]);
        }
  }
  const count = points.length / 3;
  const vertex = new Uint32Array(count * 3);
  const weight = new Float32Array(count * 3);
  const p = (v: number, k: number) => position[v * 3 + k]!;
  for (let i = 0; i < count; i++) {
    const [px, py, pz] = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
    let best = Infinity;
    for (let ring = 0; ring < 6 && best > ((ring - 1) * cell) ** 2; ring++) {
      const [cx, cy, cz] = [coord(px), coord(py), coord(pz)];
      for (let z = cz - ring; z <= cz + ring; z++)
        for (let y = cy - ring; y <= cy + ring; y++)
          for (let x = cx - ring; x <= cx + ring; x++) {
            if (Math.max(Math.abs(x - cx), Math.abs(y - cy), Math.abs(z - cz)) !== ring) continue;
            for (const t of buckets.get(key(x, y, z)) ?? []) {
              const [a, b, c] = [index[t]!, index[t + 1]!, index[t + 2]!];
              const [ax, ay, az] = [p(a, 0), p(a, 1), p(a, 2)];
              const [bx, by, bz] = [p(b, 0), p(b, 1), p(b, 2)];
              const [qx, qy, qz] = [p(c, 0), p(c, 1), p(c, 2)];
              const [v, w] = closestBarycentric(px, py, pz, ax, ay, az, bx, by, bz, qx, qy, qz);
              const d =
                (ax + (bx - ax) * v + (qx - ax) * w - px) ** 2 +
                (ay + (by - ay) * v + (qy - ay) * w - py) ** 2 +
                (az + (bz - az) * v + (qz - az) * w - pz) ** 2;
              if (d >= best) continue;
              best = d;
              vertex.set([a, b, c], i * 3);
              weight.set([1 - v - w, v, w], i * 3);
            }
          }
    }
  }
  return {
    vertex,
    weight,
    sample: (values, size) => {
      const out = new Float32Array(count * size);
      for (let i = 0; i < count; i++)
        for (let c = 0; c < 3; c++)
          for (let k = 0; k < size; k++) out[i * size + k]! += values[vertex[i * 3 + c]! * size + k]! * weight[i * 3 + c]!;
      return out;
    },
  };
}
