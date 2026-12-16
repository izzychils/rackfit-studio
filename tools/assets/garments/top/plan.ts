import type { GarmentMeasurements } from '../../../../src/domain/catalog/schema.ts';
import { clamp, lerp } from '../../core/sdf.ts';
import { cm, type TopStyle } from './style.ts';

/** The flat pattern in metres, worked out from the spec sheet. y = 0 is the hem. */
export interface TopPlan {
  length: number;
  halfChest: number;
  shoulderHalf: number;
  neckHalf: number;
  /** Height of the shoulder tip and of the armpit. */
  tipY: number;
  armpitY: number;
  armhole: number;
  thickness: number;
  sleeve: { length: number; wrist: number; cuff: number; ribCuff: number };
  ribHem: number;
  /** Rib is cut smaller than the cloth it gathers. */
  hemGather: number;
  half: number;
  nu: number;
  nv: number;
  ribRows: number;
  armpitRow: number;
  armRows: number;
  neckColumns: number;
  halfWidthAt: (y: number) => number;
  /** Row position (may be fractional) for a height above the hem. */
  rowAt: (y: number) => number;
  /** Pattern position of a grid point. */
  flat: (i: number, j: number, side: 1 | -1) => [x: number, y: number];
}

const NECK: Record<TopStyle['neckline'], { half: number; front: number; back: number; shape: number }> = {
  // `shape` is the exponent of the neckline curve: 2 is round, 1 is a V.
  crew: { half: 0.086, front: 0.085, back: 0.016, shape: 2.2 },
  vee: { half: 0.084, front: 0.17, back: 0.016, shape: 1.12 },
  scoop: { half: 0.102, front: 0.135, back: 0.05, shape: 2.3 },
  stand: { half: 0.08, front: 0.062, back: 0.014, shape: 2 },
  collar: { half: 0.078, front: 0.068, back: 0.014, shape: 2 },
  camp: { half: 0.082, front: 0.12, back: 0.014, shape: 1.2 },
  hood: { half: 0.088, front: 0.078, back: 0.016, shape: 2 },
};

export function planTop(m: GarmentMeasurements, style: TopStyle, cell: number): TopPlan {
  const need = (k: keyof GarmentMeasurements) => {
    const v = m[k];
    if (v === undefined) throw new Error(`Top pattern needs "${k}"`);
    return cm(v);
  };
  const length = need('length');
  const halfChest = need('chest') / 4;
  const halfWaist = need('waist') / 4;
  const hemHalf = need('hem') / 4;
  const shoulderHalf = need('shoulder') / 2;
  const sleeveLength = need('sleeve');
  const bicep = need('bicep');
  const cuff = need('cuff');
  const armhole = bicep / 2 + 0.03;
  const ribHem = cm(style.ribHem);
  const ribCuff = cm(style.ribCuff);
  const neck = NECK[style.neckline];

  const slope = 0.044 + shoulderHalf * 0.06;
  const tipY = length - slope;
  const armpitY = tipY - Math.sqrt(Math.max(armhole ** 2 - (halfChest - shoulderHalf) ** 2, 0.01));
  const waistY = Math.max(length - 0.43, 0.05);
  const bodyHem = ribHem > 0 ? halfWaist : hemHalf;
  const halfWidthAt = (y: number) => {
    if (y >= armpitY) return lerp(halfChest, shoulderHalf, clamp((y - armpitY) / (tipY - armpitY), 0, 1));
    if (y >= waistY) return lerp(halfWaist, halfChest, (y - waistY) / (armpitY - waistY));
    return lerp(bodyHem, halfWaist, y / waistY);
  };

  const half = Math.max(8, Math.round(halfChest / cell));
  const ribRows = ribHem > 0 ? Math.max(3, Math.round(ribHem / cell)) : 0;
  const mainRows = Math.max(8, Math.round((armpitY - ribHem) / cell));
  const armRows = Math.max(8, Math.round(armhole / cell));
  const armpitRow = ribRows + mainRows;
  const nu = half * 2 + 1;
  const nv = armpitRow + armRows + 1;
  const neckColumns = Math.max(3, Math.round((neck.half / shoulderHalf) * half));
  const neckHalf = (neckColumns / half) * shoulderHalf;
  const tail = cm(style.tail ?? 0);

  const rowY = (j: number) =>
    j <= ribRows ? (ribRows ? (j / ribRows) * ribHem : 0) : lerp(ribHem, armpitY, (j - ribRows) / mainRows);

  const flat = (i: number, j: number, side: 1 | -1): [number, number] => {
    const u = (i - half) / half;
    if (j <= armpitRow) {
      const y = rowY(j);
      // A shirt tail is lowest in the middle and curves up to the side seams.
      const rise = tail > 0 ? tail * Math.abs(u) ** 3 * (1 - clamp(y / (tail * 3.2), 0, 1)) ** 1.5 : 0;
      return [u * halfWidthAt(y), y + rise];
    }
    const t = (j - armpitRow) / armRows;
    const ax = Math.abs(u) * shoulderHalf;
    const depth = side > 0 ? neck.front : neck.back;
    const top =
      ax <= neckHalf
        ? length - depth * (1 - (ax / neckHalf) ** neck.shape) ** (1 / neck.shape)
        : length - (slope * (ax - neckHalf)) / (shoulderHalf - neckHalf);
    // An armhole curves in quickly above the armpit, then runs up to the point.
    const inward = 1 - (1 - t) ** 2.1;
    const scoop = sleeveLength > 0 ? 0.006 : 0.016;
    const width = lerp(halfChest, shoulderHalf, inward) - scoop * Math.sin(Math.PI * t) ** 1.2;
    return [u * width, lerp(armpitY, top, t)];
  };

  return {
    length,
    halfChest,
    shoulderHalf,
    neckHalf,
    tipY,
    armpitY,
    armhole,
    thickness: cm(style.thickness),
    sleeve: {
      length: sleeveLength,
      wrist: ribCuff > 0 ? Math.max(cuff * 0.68, bicep * 0.31) : cuff / 2,
      cuff: cuff / 2,
      ribCuff,
    },
    ribHem,
    hemGather: hemHalf / bodyHem,
    half,
    nu,
    nv,
    ribRows,
    armpitRow,
    armRows,
    neckColumns,
    halfWidthAt,
    rowAt: (y) => (y < ribHem ? (y / ribHem) * ribRows : ribRows + ((y - ribHem) / (armpitY - ribHem)) * mainRows),
    flat,
  };
}
