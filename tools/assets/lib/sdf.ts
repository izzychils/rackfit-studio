/** Signed distance primitives, in metres. Negative is inside. */

export type Vec3 = readonly [number, number, number];
export type Sdf = (x: number, y: number, z: number) => number;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Polynomial smooth minimum. `k` is the blend radius. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function ellipsoid(c: Vec3, r: Vec3): Sdf {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = r;
  return (x, y, z) => {
    const px = (x - cx) / rx;
    const py = (y - cy) / ry;
    const pz = (z - cz) / rz;
    const k0 = Math.hypot(px, py, pz);
    const k1 = Math.hypot(px / rx, py / ry, pz / rz);
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
}

/** Capsule whose radius changes linearly between its ends. */
export function roundCone(a: Vec3, b: Vec3, r1: number, r2: number): Sdf {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a[0];
    const pay = y - a[1];
    const paz = z - a[2];
    const yy = pax * bax + pay * bay + paz * baz;
    const zz = yy - l2;
    const qx = pax * l2 - bax * yy;
    const qy = pay * l2 - bay * yy;
    const qz = paz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}

/** Catmull-Rom resampling, so a limb has no visible joints between its keys. */
export function limb(points: readonly (readonly [Vec3, number])[], perSpan = 5): Sdf {
  const at = (i: number) => points[clamp(i, 0, points.length - 1)]!;
  const spline = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const dense: [Vec3, number][] = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let s = 0; s < perSpan; s++) {
      const t = s / perSpan;
      const k = [at(i - 1), at(i), at(i + 1), at(i + 2)] as const;
      const axis = (n: 0 | 1 | 2) => spline(k[0][0][n], k[1][0][n], k[2][0][n], k[3][0][n], t);
      dense.push([[axis(0), axis(1), axis(2)], spline(k[0][1], k[1][1], k[2][1], k[3][1], t)]);
    }
  dense.push([...points[points.length - 1]!]);
  return chain(dense, 0.002);
}

/** Round cones strung through control points with changing radius. */
export function chain(points: readonly (readonly [Vec3, number])[], k = 0.012): Sdf {
  const parts: Sdf[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, ra] = points[i]!;
    const [b, rb] = points[i + 1]!;
    parts.push(roundCone(a, b, ra, rb));
  }
  return (x, y, z) => {
    let d = parts[0]!(x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i]!(x, y, z), k);
    return d;
  };
}

/** Central-difference gradient, normalised. */
export function gradient(sdf: Sdf, x: number, y: number, z: number, e = 0.0015): [number, number, number] {
  const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
  const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
  const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

/** Distance field sampled on a grid, for fast repeated lookup during draping. */
export class SdfGrid {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly data: Float32Array;
  readonly bounds: Bounds;
  readonly cell: number;

  constructor(sdf: Sdf, bounds: Bounds, cell: number) {
    this.bounds = bounds;
    this.cell = cell;
    const { min, max } = bounds;
    this.nx = Math.ceil((max[0] - min[0]) / cell) + 1;
    this.ny = Math.ceil((max[1] - min[1]) / cell) + 1;
    this.nz = Math.ceil((max[2] - min[2]) / cell) + 1;
    this.data = new Float32Array(this.nx * this.ny * this.nz);
    let i = 0;
    for (let iz = 0; iz < this.nz; iz++)
      for (let iy = 0; iy < this.ny; iy++)
        for (let ix = 0; ix < this.nx; ix++) this.data[i++] = sdf(min[0] + ix * cell, min[1] + iy * cell, min[2] + iz * cell);
  }

  sample(x: number, y: number, z: number): number {
    const { min } = this.bounds;
    const fx = clamp((x - min[0]) / this.cell, 0, this.nx - 1.001);
    const fy = clamp((y - min[1]) / this.cell, 0, this.ny - 1.001);
    const fz = clamp((z - min[2]) / this.cell, 0, this.nz - 1.001);
    const ix = fx | 0;
    const iy = fy | 0;
    const iz = fz | 0;
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;
    const d = this.data;
    const sy = this.nx;
    const sz = this.nx * this.ny;
    const o = ix + iy * sy + iz * sz;
    const x00 = d[o]! + (d[o + 1]! - d[o]!) * tx;
    const x10 = d[o + sy]! + (d[o + sy + 1]! - d[o + sy]!) * tx;
    const x01 = d[o + sz]! + (d[o + sz + 1]! - d[o + sz]!) * tx;
    const x11 = d[o + sy + sz]! + (d[o + sy + sz + 1]! - d[o + sy + sz]!) * tx;
    const y0 = x00 + (x10 - x00) * ty;
    const y1 = x01 + (x11 - x01) * ty;
    return y0 + (y1 - y0) * tz;
  }
}
