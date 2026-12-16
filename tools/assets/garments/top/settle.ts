import type { Vec3 } from '../../core/sdf.ts';
import { add, mixVec, sub } from '../../surface/geo.ts';
import type { Clear } from './neck-ring.ts';

/** Smooths a lofted sheet around the neck, so it never shows the mesh below. */
export function settle(rows: Vec3[][], closed: boolean, passes = 3): Vec3[][] {
  let now = rows;
  for (let p = 0; p < passes; p++)
    now = now.map((row) =>
      row.map((v, c) => {
        if (!closed && (c === 0 || c === row.length - 1)) return v;
        const [a, b] = [row[(c + row.length - 1) % row.length]!, row[(c + 1) % row.length]!];
        return mixVec(mixVec(a, b, 0.5), v, 0.5);
      }),
    );
  return now;
}

/**
 * Lifts a sheet clear of what it lies on, then shares the lift with its
 * neighbours. The sheet keeps its own clean edge instead of copying every bump.
 */
export function layOver(rows: Vec3[][], gap: (row: number) => number, clear: Clear): Vec3[][] {
  let lift = rows.map((row, r) => row.map((p) => sub(clear(p, gap(r)), p)));
  const mean = (list: (Vec3 | undefined)[]): Vec3 => {
    const found = list.filter((v): v is Vec3 => v !== undefined);
    return found.reduce<Vec3>((s, v) => add(s, v, 1 / found.length), [0, 0, 0]);
  };
  for (let pass = 0; pass < 7; pass++)
    lift = lift.map((row, r) => row.map((v, c) => mean([v, v, row[c - 1], row[c + 1], lift[r - 1]?.[c], lift[r + 1]?.[c]])));
  return rows.map((row, r) => row.map((p, c) => clear(add(p, lift[r]![c]!), gap(r) * 0.25)));
}
