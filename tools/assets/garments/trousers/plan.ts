import type { GarmentMeasurements } from '../../../../src/domain/catalog/schema.ts';
import { clamp, lerp, smoothstep } from '../../core/sdf.ts';
import type { TrouserStyle } from './style.ts';

/** The flat pattern of one leg half, in metres. y = 0 is the hem. */
export interface TrouserPlan {
  inseam: number;
  waistY: number;
  hipY: number;
  thickness: number;
  half: number;
  nu: number;
  nv: number;
  legRows: number;
  ribRows: number;
  ribGather: number;
  rowY: (j: number) => number;
  /** Row position (may be fractional) for a height above the hem. */
  rowAt: (y: number) => number;
  /** x runs from the outseam (u = 0) to the inseam or centre seam (u = 1). */
  edges: (y: number) => [outer: number, inner: number];
  widthAt: (y: number) => number;
}

export function planTrousers(m: GarmentMeasurements, style: TrouserStyle, cell: number): TrouserPlan {
  const need = (k: keyof GarmentMeasurements) => {
    const v = m[k];
    if (v === undefined) throw new Error(`Trouser pattern needs "${k}"`);
    return v / 100;
  };
  const [hip, waist, thigh, hem, inseam] = [need('hip'), need('waist'), need('thigh'), need('hem'), need('inseam')];
  const waistY = inseam + need('rise');
  const hipY = inseam + 0.1;
  const extension = Math.max(0.02, thigh / 2 - hip / 4);
  const rib = (style.ribCuff ?? 0) / 100;
  const ankle = rib > 0 ? Math.max(hem, thigh * 0.62) : hem;

  const half = Math.max(9, Math.round(thigh / 2 / cell));
  const ribRows = rib > 0 ? Math.max(4, Math.round(rib / cell)) : 0;
  const mainRows = Math.round((inseam - rib) / cell);
  const legRows = ribRows + mainRows;
  const topRows = Math.round((waistY - inseam) / cell);
  const rowY = (j: number) => {
    if (j <= ribRows) return ribRows ? (j / ribRows) * rib : 0;
    if (j <= legRows) return lerp(rib, inseam, (j - ribRows) / mainRows);
    return lerp(inseam, waistY, (j - legRows) / topRows);
  };
  const rowAt = (y: number) => {
    if (y < rib) return (y / rib) * ribRows;
    if (y <= inseam) return ribRows + ((y - rib) / (inseam - rib)) * mainRows;
    return legRows + ((y - inseam) / (waistY - inseam)) * topRows;
  };
  const edges = (y: number): [number, number] => {
    if (y <= inseam) {
      const t = clamp(y / inseam, 0, 1);
      const w = lerp(ankle / 2, thigh / 2, t ** 1.25);
      const centre = lerp(0.1, (hip / 4 - extension) / 2, smoothstep(0.2, 1, t));
      return [centre + w / 2, centre - w / 2];
    }
    const inner = -extension * (1 - smoothstep(inseam, inseam + 0.075, y)) ** 2;
    const outer = y < hipY ? hip / 4 : lerp(hip / 4, waist / 4, smoothstep(hipY, waistY, y));
    return [outer, inner];
  };
  return {
    inseam,
    waistY,
    hipY,
    thickness: style.thickness / 100,
    half,
    nu: half + 1,
    nv: legRows + topRows + 1,
    legRows,
    ribRows,
    ribGather: hem / ankle,
    rowY,
    rowAt,
    edges,
    widthAt: (y) => {
      const [outer, inner] = edges(y);
      return outer - inner;
    },
  };
}
