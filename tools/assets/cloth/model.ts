import type { Vec3 } from '../core/sdf.ts';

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
  /** Material slot per cell. */
  material: (row: number, col: number) => string;
  /** Scales the rest length along u per row, or along v per column: ribbing. */
  gatherU?: (row: number) => number;
  gatherV?: (col: number) => number;
  /** Resistance to folding, 0 to 1. Higher is a stiffer, smoother cloth. */
  bend: number;
}

/** A vertex kept on a plane, such as a belted waistband or a cuff at the wrist. */
export interface Hold {
  v: number;
  p: Vec3;
  n: Vec3;
  /** Share of the error corrected per pass. */
  k: number;
}

export interface ClothModel {
  position: Float64Array;
  /** Distance each vertex keeps from the body. */
  offset: Float64Array;
  panels: Panel[];
  holds: Hold[];
  pinned: number[];
  /** Edges reinforced with tape, such as a neckline: vertex loops and their rest scale. */
  tapes: { loop: number[]; rest: number[] }[];
}

/** Collects cloth vertices while panels are being cut. */
export class VertexPool {
  readonly position: number[] = [];
  readonly offset: number[] = [];
  add(p: Vec3, offset: number): number {
    this.position.push(p[0], p[1], p[2]);
    this.offset.push(offset);
    return this.offset.length - 1;
  }
  at(v: number): [number, number, number] {
    return [this.position[v * 3]!, this.position[v * 3 + 1]!, this.position[v * 3 + 2]!];
  }
}

/** Quads of every panel, for anything that treats the garment as one mesh. */
export function quadsOf(panels: readonly Panel[]): Uint32Array {
  const out: number[] = [];
  for (const p of panels)
    for (let j = 0; j + 1 < p.nv; j++)
      for (let i = 0; i + 1 < p.nu; i++) {
        const [a, b, c, d] = [j * p.nu + i, j * p.nu + i + 1, (j + 1) * p.nu + i + 1, (j + 1) * p.nu + i].map((k) => p.grid[k]!);
        if (p.facing > 0) out.push(a!, b!, c!, d!);
        else out.push(a!, d!, c!, b!);
      }
  return Uint32Array.from(out);
}

/** Unique edges of a quad mesh, with how many faces use each. */
export function edgesOf(quads: ArrayLike<number>, vertices: number): { a: number; b: number; faces: number }[] {
  const seen = new Map<number, { a: number; b: number; faces: number }>();
  for (let f = 0; f < quads.length; f += 4)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [quads[f + k]!, quads[f + ((k + 1) & 3)]!];
      if (a === b) continue;
      const key = Math.min(a, b) * vertices + Math.max(a, b);
      const e = seen.get(key);
      if (e) e.faces++;
      else seen.set(key, { a, b, faces: 1 });
    }
  return [...seen.values()];
}
