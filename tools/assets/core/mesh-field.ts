import { SdfGrid, type Bounds } from './sdf.ts';

/**
 * Signed distance to a closed triangle mesh, sampled on a grid. Exact near the
 * surface, where cloth touches it, and swept outwards everywhere else.
 */
export function meshField(
  position: ArrayLike<number>,
  index: ArrayLike<number>,
  bounds: Bounds,
  cell: number,
  band = 3,
): SdfGrid {
  const grid = SdfGrid.empty(bounds, cell);
  const { nx, ny, nz, data } = grid;
  const [x0, y0, z0] = bounds.min;
  const far = 1e6;
  const squared = new Float64Array(data.length).fill(far);
  const nearest = new Float64Array(data.length).fill(Math.sqrt(far));
  const at = (x: number, y: number, z: number) => x + y * nx + z * nx * ny;
  // Crossings of each grid line along z, for the inside test.
  const winding = new Int16Array(nx * ny * (nz + 1));

  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [ax, ay, az] = [position[a]!, position[a + 1]!, position[a + 2]!];
    const [bx, by, bz] = [position[b]!, position[b + 1]!, position[b + 2]!];
    const [cx, cy, cz] = [position[c]!, position[c + 1]!, position[c + 2]!];
    const lo = (p: number, q: number, r: number, o: number) => Math.floor((Math.min(p, q, r) - o) / cell) - band;
    const hi = (p: number, q: number, r: number, o: number) => Math.ceil((Math.max(p, q, r) - o) / cell) + band;
    const [ix0, ix1] = [Math.max(0, lo(ax, bx, cx, x0)), Math.min(nx - 1, hi(ax, bx, cx, x0))];
    const [iy0, iy1] = [Math.max(0, lo(ay, by, cy, y0)), Math.min(ny - 1, hi(ay, by, cy, y0))];
    const [iz0, iz1] = [Math.max(0, lo(az, bz, cz, z0)), Math.min(nz - 1, hi(az, bz, cz, z0))];
    // A ball around the triangle says cheaply whether it can be nearer than what is known.
    const [mx, my, mz] = [(ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3];
    const radius =
      Math.sqrt(
        Math.max(
          (ax - mx) ** 2 + (ay - my) ** 2 + (az - mz) ** 2,
          (bx - mx) ** 2 + (by - my) ** 2 + (bz - mz) ** 2,
          (cx - mx) ** 2 + (cy - my) ** 2 + (cz - mz) ** 2,
        ),
      ) + 1e-7;
    for (let z = iz0; z <= iz1; z++) {
      const pz = z0 + z * cell;
      for (let y = iy0; y <= iy1; y++) {
        const py = y0 + y * cell;
        const side = (py - my) * (py - my) + (pz - mz) * (pz - mz);
        for (let x = ix0; x <= ix1; x++) {
          const px = x0 + x * cell;
          const o = at(x, y, z);
          const reach = nearest[o]! + radius;
          if ((px - mx) * (px - mx) + side > reach * reach) continue;
          const d = triangleDistance2(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz);
          if (d >= squared[o]!) continue;
          squared[o] = d;
          nearest[o] = Math.sqrt(d);
        }
      }
    }
    // A nudge off the lattice keeps edges from being counted twice.
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area === 0) continue;
    for (let y = Math.max(0, iy0); y <= iy1; y++)
      for (let x = Math.max(0, ix0); x <= ix1; x++) {
        const px = x0 + x * cell + 1.37e-6;
        const py = y0 + y * cell + 2.11e-6;
        const u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area;
        const v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area;
        const w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = Math.ceil((u * az + v * bz + w * cz - z0) / cell);
        winding[x + y * nx + Math.max(0, Math.min(nz, z)) * nx * ny]! += area > 0 ? 1 : -1;
      }
  }

  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      let turns = 0;
      for (let z = 0; z < nz; z++) {
        const o = at(x, y, z);
        turns += winding[o]!;
        const d = squared[o]!;
        data[o] = (d === far ? far : Math.sqrt(d)) * (turns !== 0 ? -1 : 1);
      }
    }
  sweep(data, nx, ny, nz, cell);
  return grid;
}

/** Extends distances outwards from the exact band, in both directions. */
function sweep(data: Float32Array, nx: number, ny: number, nz: number, cell: number): void {
  const limit = 1e5;
  const [sy, sz] = [nx, nx * ny];
  for (let pass = 0; pass < 2; pass++)
    for (const flip of [false, true])
      for (let k = 0; k < nz; k++) {
        const z = flip ? nz - 1 - k : k;
        for (let j = 0; j < ny; j++) {
          const y = flip ? ny - 1 - j : j;
          for (let i = 0; i < nx; i++) {
            const x = flip ? nx - 1 - i : i;
            const o = x + y * sy + z * sz;
            const v = data[o]!;
            if (v < limit && v > -limit) continue;
            // Cells that are still unknown hold a number past the limit, so they never win.
            let best = limit;
            if (x > 0) best = Math.min(best, Math.abs(data[o - 1]!));
            if (x < nx - 1) best = Math.min(best, Math.abs(data[o + 1]!));
            if (y > 0) best = Math.min(best, Math.abs(data[o - sy]!));
            if (y < ny - 1) best = Math.min(best, Math.abs(data[o + sy]!));
            if (z > 0) best = Math.min(best, Math.abs(data[o - sz]!));
            if (z < nz - 1) best = Math.min(best, Math.abs(data[o + sz]!));
            if (best < limit) data[o] = Math.sign(v) * (best + cell * 0.9);
          }
        }
      }
}

/** Squared distance from a point to a triangle (Ericson, Real-Time Collision Detection). */
export function triangleDistance2(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): number {
  closestBarycentric(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz);
  const v = result[0];
  const w = result[1];
  const dx = ax + (bx - ax) * v + (cx - ax) * w - px;
  const dy = ay + (by - ay) * v + (cy - ay) * w - py;
  const dz = az + (bz - az) * v + (cz - az) * w - pz;
  return dx * dx + dy * dy + dz * dz;
}

const result: [number, number] = [0, 0];
const give = (v: number, w: number) => {
  result[0] = v;
  result[1] = w;
  return result;
};

/** Weights of b and c at the closest point. The array is reused between calls. */
export function closestBarycentric(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): readonly [number, number] {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const acx = cx - ax;
  const acy = cy - ay;
  const acz = cz - az;
  const d1 = abx * (px - ax) + aby * (py - ay) + abz * (pz - az);
  const d2 = acx * (px - ax) + acy * (py - ay) + acz * (pz - az);
  if (d1 <= 0 && d2 <= 0) return give(0, 0);
  const d3 = abx * (px - bx) + aby * (py - by) + abz * (pz - bz);
  const d4 = acx * (px - bx) + acy * (py - by) + acz * (pz - bz);
  if (d3 >= 0 && d4 <= d3) return give(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return give(d1 / (d1 - d3), 0);
  const d5 = abx * (px - cx) + aby * (py - cy) + abz * (pz - cz);
  const d6 = acx * (px - cx) + acy * (py - cy) + acz * (pz - cz);
  if (d6 >= 0 && d5 <= d6) return give(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return give(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return give(1 - w, w);
  }
  const k = 1 / (va + vb + vc);
  return give(vb * k, vc * k);
}
