import { merge, type Mesh } from '../core/mesh.ts';
import type { Vec3 } from '../core/sdf.ts';

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mixVec = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * Mesh under construction. Vertex colour carries data, not colour: red is
 * ambient light, green is how freely the cloth can move in a breeze.
 */
export class Geo {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly uv: number[] = [];
  readonly col: number[] = [];
  readonly idx: number[] = [];

  vertex(p: Vec3, n: Vec3, uv: readonly [number, number], light = 1, free = 0): number {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    this.col.push(light, free, 1);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, a, c, d);
  }
  mesh(): Mesh {
    return {
      position: new Float32Array(this.pos),
      normal: new Float32Array(this.nor),
      uv: new Float32Array(this.uv),
      color: new Float32Array(this.col),
      index: new Uint32Array(this.idx),
    };
  }
}

/** Geometry by material slot. */
export type Parts = Map<string, Mesh>;

export function addPart(parts: Parts, name: string, mesh: Mesh): void {
  const existing = parts.get(name);
  parts.set(name, existing ? merge([existing, mesh]) : mesh);
}

/** Skins a grid of points. Normals are averaged, and closed grids are welded. */
export function sheet(
  rows: readonly (readonly Vec3[])[],
  options: {
    closed?: boolean;
    flip?: boolean;
    light?: (row: number, col: number) => number;
    free?: (row: number, col: number) => number;
    uv?: (row: number, col: number) => readonly [number, number];
  } = {},
): Mesh {
  const { closed = false, flip = false, light = () => 1, free = () => 0 } = options;
  const n = rows[0]!.length;
  const cols = closed ? n + 1 : n;
  const at = (r: number, c: number) => rows[r]![c % n]!;
  const normal: [number, number, number][] = Array.from({ length: rows.length * cols }, () => [0, 0, 0]);
  for (let r = 0; r + 1 < rows.length; r++)
    for (let c = 0; c + 1 < cols; c++) {
      const f = cross(sub(at(r + 1, c + 1), at(r, c)), sub(at(r + 1, c), at(r, c + 1)));
      for (const k of [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1])
        for (let a = 0; a < 3; a++) normal[k]![a]! += f[a]! * (flip ? 1 : -1);
    }
  if (closed)
    for (let r = 0; r < rows.length; r++) {
      const [a, b] = [normal[r * cols]!, normal[r * cols + n]!];
      const s: [number, number, number] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
      normal[r * cols] = s;
      normal[r * cols + n] = s;
    }
  const g = new Geo();
  const along: number[] = new Array<number>(cols).fill(0);
  for (let r = 0; r < rows.length; r++) {
    let around = 0;
    for (let c = 0; c < cols; c++) {
      if (r > 0) along[c]! += Math.hypot(...sub(at(r, c), at(r - 1, c)));
      if (c > 0) around += Math.hypot(...sub(at(r, c), at(r, c - 1)));
      g.vertex(at(r, c), unit(normal[r * cols + c]!), options.uv?.(r, c) ?? [around, along[c]!], light(r, c), free(r, c));
    }
  }
  for (let r = 0; r + 1 < rows.length; r++)
    for (let c = 0; c + 1 < cols; c++) {
      const a = r * cols + c;
      if (flip) g.quad(a, a + 1, a + cols + 1, a + cols);
      else g.quad(a, a + cols, a + cols + 1, a + 1);
    }
  return g.mesh();
}
