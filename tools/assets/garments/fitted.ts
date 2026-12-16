import type { Morph } from '../../../src/domain/avatar/profile.ts';
import type { SdfGrid } from '../core/sdf.ts';
import type { Parts } from '../surface/geo.ts';

/** A garment draped on one body, with blend shapes for larger ones. */
export interface Fitted {
  parts: Parts;
  limits: Record<Morph, number>;
  /** Worst body penetration found, in millimetres, before skin tuck. */
  clipMm: number;
}

export function penetration(x: Float64Array, grid: SdfGrid): number {
  let worst = 0;
  for (let i = 0; i < x.length; i += 3) worst = Math.max(worst, -grid.sample(x[i]!, x[i + 1]!, x[i + 2]!));
  return worst;
}
