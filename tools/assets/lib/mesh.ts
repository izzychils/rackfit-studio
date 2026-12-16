import { MeshoptSimplifier } from 'meshoptimizer';
import { gradient, type Bounds, type Sdf } from './sdf.ts';

/** Render-ready geometry. Deltas are per morph target, same length as positions. */
export interface Mesh {
  position: Float32Array;
  normal: Float32Array;
  uv?: Float32Array;
  /** Linear RGB, used for baked occlusion and region masks. */
  color?: Float32Array;
  index: Uint32Array;
  targets?: { name: string; position: Float32Array; normal: Float32Array }[];
}

/** Naive surface nets: one vertex per crossing cell, quads between neighbours. */
export function surfaceNets(sdf: Sdf, bounds: Bounds, cell: number): { position: Float32Array; index: Uint32Array } {
  const { min, max } = bounds;
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const sy = nx;
  const sz = nx * ny;
  const field = new Float32Array(nx * ny * nz);
  for (let z = 0, i = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) field[i++] = sdf(min[0] + x * cell, min[1] + y * cell, min[2] + z * cell);

  const vertexOf = new Int32Array(field.length).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  const corners = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [0, 4],
    [1, 3],
    [1, 5],
    [2, 3],
    [2, 6],
    [3, 7],
    [4, 5],
    [4, 6],
    [5, 7],
    [6, 7],
  ];

  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        const o = x + y * sy + z * sz;
        let mask = 0;
        for (let c = 0; c < 8; c++) if (field[o + corners[c]!]! < 0) mask |= 1 << c;
        if (mask === 0 || mask === 255) continue;
        let px = 0;
        let py = 0;
        let pz = 0;
        let n = 0;
        for (const [a, b] of edges) {
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
          const fa = field[o + corners[a]!]!;
          const fb = field[o + corners[b]!]!;
          const t = fa / (fa - fb);
          px += (a & 1) + ((b & 1) - (a & 1)) * t;
          py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          pz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          n++;
        }
        vertexOf[o] = pos.length / 3;
        pos.push(min[0] + (x + px / n) * cell, min[1] + (y + py / n) * cell, min[2] + (z + pz / n) * cell);
      }

  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const o = x + y * sy + z * sz;
        const inside = field[o]! < 0;
        if (inside !== field[o + 1]! < 0)
          quad(vertexOf[o - sy - sz]!, vertexOf[o - sz]!, vertexOf[o]!, vertexOf[o - sy]!, !inside);
        if (inside !== field[o + sy]! < 0)
          quad(vertexOf[o - 1 - sz]!, vertexOf[o - 1]!, vertexOf[o]!, vertexOf[o - sz]!, !inside);
        if (inside !== field[o + sz]! < 0)
          quad(vertexOf[o - 1 - sy]!, vertexOf[o - sy]!, vertexOf[o]!, vertexOf[o - 1]!, !inside);
      }
  return { position: new Float32Array(pos), index: new Uint32Array(idx) };
}

/** Newton steps onto the zero level of a field. */
export function project(position: Float32Array, sdf: Sdf, steps = 4): void {
  for (let i = 0; i < position.length; i += 3) {
    for (let s = 0; s < steps; s++) {
      const x = position[i]!;
      const y = position[i + 1]!;
      const z = position[i + 2]!;
      const d = sdf(x, y, z);
      if (Math.abs(d) < 1e-5) break;
      const [gx, gy, gz] = gradient(sdf, x, y, z);
      const step = Math.max(-0.02, Math.min(0.02, d)) * 0.9;
      position[i] = x - gx * step;
      position[i + 1] = y - gy * step;
      position[i + 2] = z - gz * step;
    }
  }
}

export async function simplify(
  mesh: { position: Float32Array; index: Uint32Array },
  targetTriangles: number,
  error = 0.01,
): Promise<{ position: Float32Array; index: Uint32Array }> {
  await MeshoptSimplifier.ready;
  const [index] = MeshoptSimplifier.simplify(mesh.index, mesh.position, 3, targetTriangles * 3, error, ['ErrorAbsolute']);
  return compact(mesh.position, index);
}

/** Drops unreferenced vertices. */
export function compact(position: Float32Array, index: Uint32Array): { position: Float32Array; index: Uint32Array } {
  const remap = new Int32Array(position.length / 3).fill(-1);
  const out: number[] = [];
  const idx = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) {
    const v = index[i]!;
    if (remap[v] === -1) {
      remap[v] = out.length / 3;
      out.push(position[v * 3]!, position[v * 3 + 1]!, position[v * 3 + 2]!);
    }
    idx[i] = remap[v]!;
  }
  return { position: new Float32Array(out), index: idx };
}

export function vertexNormals(position: Float32Array, index: Uint32Array): Float32Array {
  const n = new Float32Array(position.length);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]! * 3;
    const b = index[i + 1]! * 3;
    const c = index[i + 2]! * 3;
    const ux = position[b]! - position[a]!;
    const uy = position[b + 1]! - position[a + 1]!;
    const uz = position[b + 2]! - position[a + 2]!;
    const vx = position[c]! - position[a]!;
    const vy = position[c + 1]! - position[a + 1]!;
    const vz = position[c + 2]! - position[a + 2]!;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      n[v]! += nx;
      n[v + 1]! += ny;
      n[v + 2]! += nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
    n[i]! /= l;
    n[i + 1]! /= l;
    n[i + 2]! /= l;
  }
  return n;
}

export function sdfNormals(position: Float32Array, sdf: Sdf): Float32Array {
  const n = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) n.set(gradient(sdf, position[i]!, position[i + 1]!, position[i + 2]!, 0.003), i);
  return n;
}

export const subtract = (a: Float32Array, b: Float32Array): Float32Array => a.map((v, i) => v - b[i]!);

/** Joins meshes that share the same attributes and targets. */
export function merge(meshes: Mesh[]): Mesh {
  const concat = (pick: (m: Mesh) => Float32Array | undefined) => {
    const parts = meshes.map(pick);
    if (parts.some((p) => !p)) return undefined;
    const out = new Float32Array(parts.reduce((n, p) => n + p!.length, 0));
    let o = 0;
    for (const p of parts) {
      out.set(p!, o);
      o += p!.length;
    }
    return out;
  };
  const index = new Uint32Array(meshes.reduce((n, m) => n + m.index.length, 0));
  let o = 0;
  let base = 0;
  for (const m of meshes) {
    for (const v of m.index) index[o++] = v + base;
    base += m.position.length / 3;
  }
  const names = meshes[0]?.targets?.map((t) => t.name) ?? [];
  const uv = concat((m) => m.uv);
  const color = concat((m) => m.color);
  return {
    position: concat((m) => m.position)!,
    normal: concat((m) => m.normal)!,
    ...(uv && { uv }),
    ...(color && { color }),
    index,
    ...(names.length > 0 && {
      targets: names.map((name, i) => ({
        name,
        position: concat((m) => m.targets?.[i]?.position)!,
        normal: concat((m) => m.targets?.[i]?.normal)!,
      })),
    }),
  };
}
