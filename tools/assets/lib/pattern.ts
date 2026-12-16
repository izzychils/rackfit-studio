import type { GarmentMeasurements } from '../../../src/domain/catalog/schema.ts';
import type { Body } from './body.ts';
import type { ClothModel, Panel } from './cloth.ts';
import { clamp, lerp, smoothstep, type Vec3 } from './sdf.ts';

export interface TopStyle {
  neckline: 'crew' | 'stand' | 'collar' | 'hood';
  /** Ribbed hem and cuffs, height in cm. 0 means a plain hem. */
  ribHem: number;
  ribCuff: number;
  ribNeck: number;
  closure: 'none' | 'zip' | 'buttons';
  pockets: 'none' | 'welt' | 'chest' | 'kangaroo' | 'patch';
  /** Resistance to folding. Higher is a stiffer, smoother cloth. */
  bend: number;
  /** Cloth thickness in cm, including padding. */
  thickness: number;
}

const cm = (v: number) => v / 100;
/** How far above its resting place a garment starts, in metres. */
const LIFT = 0.05;

/** Everything derived from the spec sheet that trims also need to know. */
export interface TopLayout {
  model: ClothModel;
  front: Panel;
  back: Panel;
  collar?: Panel;
  sleeves: Panel[];
  /** Column index of the centre front. */
  centre: number;
  ribRows: number;
  armpitRow: number;
  halfWidthAt: (y: number) => number;
  /** Row position (may be fractional) for a height above the hem, in metres. */
  rowAt: (y: number) => number;
  neckColumns: number;
  length: number;
}

type Place =
  | { kind: 'body'; body: Body }
  /** On a hanger with the highest shoulder point at the origin. */
  | { kind: 'hanger'; halfWidth: number; barTop: (x: number) => number };

class Builder {
  readonly pos: number[] = [];
  readonly offset: number[] = [];
  add(p: Vec3, offset: number): number {
    this.pos.push(...p);
    this.offset.push(offset);
    return this.offset.length - 1;
  }
}

const ellipsePerimeter = (a: number, b: number) => {
  const h = ((a - b) / (a + b)) ** 2;
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
};

/** Point and frame along the arm centre line, extended past the fingertips. */
function armFrame(body: Body, d: number): { p: Vec3; r: number; dir: [number, number] } {
  const { points, radii } = body.arm;
  let rest = d;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (rest <= l || i + 2 === points.length) {
      const t = rest / l;
      return {
        p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
        r: lerp(radii[i]!, radii[i + 1]!, clamp(t, 0, 1)),
        dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      };
    }
    rest -= l;
  }
  throw new Error('unreachable');
}

/** Shoulder joint to wrist along the arm. */
function armLength(body: Body): number {
  const p = body.arm.points;
  let l = 0;
  for (let i = 0; i + 2 < p.length; i++)
    l += Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1], p[i + 1]![2] - p[i]![2]);
  return l;
}

export function cutTop(m: GarmentMeasurements, style: TopStyle, place: Place, cell: number): TopLayout {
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
  const armhole = need('bicep') / 2 + 0.03;
  const thickness = cm(style.thickness);

  const slope = 0.042 + shoulderHalf * 0.04;
  const neckHalf0 = style.neckline === 'crew' ? 0.088 : 0.084;
  const neckDepthFront = style.neckline === 'crew' ? 0.085 : 0.07;
  const neckDepthBack = 0.016;

  const ribHem = cm(style.ribHem);
  const tipY = length - slope;
  const armpitY = tipY - Math.sqrt(Math.max(armhole ** 2 - (halfChest - shoulderHalf) ** 2, 0.01));
  const waistY = Math.max(length - 0.43, 0.05);
  const bodyHem = ribHem > 0 ? halfWaist : hemHalf;
  const halfWidthAt = (y: number) => {
    if (y >= armpitY) return lerp(halfChest, shoulderHalf, clamp((y - armpitY) / (tipY - armpitY), 0, 1));
    if (y >= waistY) return lerp(halfWaist, halfChest, (y - waistY) / (armpitY - waistY));
    return lerp(bodyHem, halfWaist, y / waistY);
  };

  const half = Math.max(6, Math.round(halfChest / cell));
  const nu = half * 2 + 1;
  const ribRows = ribHem > 0 ? Math.max(3, Math.round(ribHem / cell)) : 0;
  const mainRows = Math.max(6, Math.round((armpitY - ribHem) / cell));
  const armRows = Math.max(6, Math.round(armhole / cell));
  const armpitRow = ribRows + mainRows;
  const nv = armpitRow + armRows + 1;
  const neckColumns = Math.max(2, Math.round((neckHalf0 / shoulderHalf) * half));
  const neckHalf = (neckColumns / half) * shoulderHalf;

  const rowY = (j: number) =>
    j <= ribRows ? (ribRows ? (j / ribRows) * ribHem : 0) : lerp(ribHem, armpitY, (j - ribRows) / mainRows);
  const rowAt = (y: number) => (y < ribHem ? (y / ribHem) * ribRows : ribRows + ((y - ribHem) / (armpitY - ribHem)) * mainRows);

  const flatPoint = (i: number, j: number, side: 1 | -1): [number, number] => {
    const u = (i - half) / half;
    if (j <= armpitRow) {
      const y = rowY(j);
      return [u * halfWidthAt(y), y];
    }
    const t = (j - armpitRow) / armRows;
    const ax = Math.abs(u) * shoulderHalf;
    const depth = side > 0 ? neckDepthFront : neckDepthBack;
    const top =
      ax <= neckHalf
        ? length - depth * Math.sqrt(Math.max(0, 1 - (ax / neckHalf) ** 2))
        : length - (slope * (ax - neckHalf)) / (shoulderHalf - neckHalf);
    return [u * lerp(halfChest, shoulderHalf, t), lerp(armpitY, top, t)];
  };

  const b = new Builder();
  const onBody = place.kind === 'body' ? place.body : undefined;
  const sk = onBody?.skeleton;
  const hpsY = sk ? sk.y.neck + 0.02 : 0;

  const bodyPoint = (i: number, j: number, side: 1 | -1): Vec3 => {
    const u = (i - half) / half;
    const [fx, fy] = flatPoint(i, j, side);
    if (!sk) {
      const t = clamp((j - armpitRow) / armRows, 0, 1);
      // The shoulder seam starts above the hanger bar, with a panel either side.
      const open = (0.004 + thickness + 0.02 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.6 * t)) * Math.sqrt(1 - t ** 6);
      const atNeck = Math.abs(u) * shoulderHalf < neckHalf;
      return [fx, fy - length + 0.026 * smoothstep(0.3, 1, t), side * (atNeck ? Math.max(open, 0.03 * t) : open)];
    }
    const phi = (u * Math.PI) / 2;
    const ring = (y: number): Vec3 => {
      const hw = halfWidthAt(Math.min(y, armpitY));
      const ratio = 0.74;
      const a = (4 * hw) / ellipsePerimeter(1, ratio);
      return [a * Math.sin(phi), 0, side * a * ratio * Math.cos(phi)];
    };
    const y = hpsY - length + fy;
    if (j <= armpitRow) {
      const r = ring(fy);
      return [r[0], y + LIFT * smoothstep(0.5, 1, j / armpitRow), r[2]];
    }
    const t = (j - armpitRow) / armRows;
    const r = ring(armpitY);
    const ax = Math.abs(u) * shoulderHalf;
    let top: Vec3;
    if (ax <= neckHalf) {
      const a = ((ax / neckHalf) * Math.PI) / 2;
      top = [Math.sign(u) * neckHalf * Math.sin(a), 0, side * 0.085 * Math.cos(a) - 0.015];
    } else top = [u * shoulderHalf, 0, -0.016];
    // Start clear of the body and above it, so the jacket is lowered on.
    const e = t ** 5;
    return [lerp(r[0], top[0], t), y + LIFT, lerp(r[2] * 1.1, top[2], e)];
  };

  const makeTorsoPanel = (side: 1 | -1, shared?: Panel): Panel => {
    const grid = new Int32Array(nu * nv);
    const flat = new Float64Array(nu * nv * 2);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * nu + i;
        const [fx, fy] = flatPoint(i, j, side);
        flat[k * 2] = fx;
        flat[k * 2 + 1] = fy;
        const sideSeam = (i === 0 || i === nu - 1) && j <= armpitRow;
        const shoulderSeam = j === nv - 1 && Math.abs(i - half) >= neckColumns;
        grid[k] = shared && (sideSeam || shoulderSeam) ? shared.grid[k]! : b.add(bodyPoint(i, j, side), thickness / 2 + 0.003);
      }
    return {
      id: side > 0 ? 'front' : 'back',
      nu,
      nv,
      grid,
      flat,
      facing: side,
      bend: style.bend,
      material: (row) => (row < ribRows ? 'rib' : 'shell'),
      ...(ribRows > 0 && { gatherU: (row: number) => (row < ribRows ? hemHalf / bodyHem : 1) }),
    };
  };
  const front = makeTorsoPanel(1);
  const back = makeTorsoPanel(-1, front);

  // Sleeves grow out of the armhole, so their first column is the body's edge.
  const holds: ClothModel['holds'] = [];
  // The shoulder seam rests along the hanger. Everything else hangs from it.
  const pinned: number[] = [];
  if (place.kind === 'hanger')
    for (let i = 0; i < nu; i++) {
      const v = front.grid[(nv - 1) * nu + i]!;
      const x = Math.abs(b.pos[v * 3]!);
      if (Math.abs(i - half) < neckColumns || x > place.halfWidth) continue;
      b.pos[v * 3 + 1] = place.barTop(x) + b.offset[v]!;
      b.pos[v * 3 + 2] = 0;
      pinned.push(v);
    }
  const sleeves: Panel[] = [];
  if (sleeveLength > 0) {
    const ribCuff = cm(style.ribCuff);
    const along = Math.max(5, Math.round(sleeveLength / cell));
    const cuffCols = ribCuff > 0 ? Math.max(3, Math.round(ribCuff / cell)) : 0;
    // Between a T-shirt laid flat and an arm at rest, as jackets are cut.
    const phi = (56 * Math.PI) / 180;
    const d: [number, number] = [Math.cos(phi), -Math.sin(phi)];
    const n: [number, number] = [Math.sin(phi), Math.cos(phi)];
    const wrist = ribCuff > 0 ? Math.max(need('cuff') * 0.68, (need('bicep') * 0.62) / 2) : need('cuff') / 2;
    const cuffGather = ribCuff > 0 ? need('cuff') / 2 / wrist : 1;
    const snu = along + 1;
    const snv = armRows + 1;
    const colT = (c: number) => {
      if (cuffCols === 0 || c <= along - cuffCols) return (c / (along - cuffCols)) * (1 - ribCuff / sleeveLength);
      return 1 - ((along - c) / cuffCols) * (ribCuff / sleeveLength);
    };
    // A cuff stops at the hand. Any extra sleeve length stacks above the wrist.
    const drop = onBody ? Math.max(0, shoulderHalf - onBody.dims.shoulder / 200) + 0.012 : 0;
    const wristAt = onBody ? armLength(onBody) + (ribCuff > 0 ? 0.02 : 0.04) : Infinity;
    const reach = Math.min(sleeveLength, wristAt - drop);
    for (const hand of [1, -1] as const) {
      let frontSleeve: Panel | undefined;
      for (const side of [1, -1] as const) {
        const torso = side > 0 ? front : back;
        const grid = new Int32Array(snu * snv);
        const flat = new Float64Array(snu * snv * 2);
        const edgeCol = hand > 0 ? nu - 1 : 0;
        for (let r = 0; r < snv; r++)
          for (let c = 0; c < snu; c++) {
            const k = r * snu + c;
            const edge = (armpitRow + r) * nu + edgeCol;
            const e0: [number, number] = [Math.abs(torso.flat[edge * 2]!), torso.flat[edge * 2 + 1]!];
            const v = r / armRows;
            const tip: [number, number] = [shoulderHalf + d[0] * sleeveLength, tipY + d[1] * sleeveLength];
            const e1: [number, number] = [tip[0] - n[0] * wrist * (1 - v), tip[1] - n[1] * wrist * (1 - v)];
            const t = colT(c);
            const fx = lerp(e0[0], e1[0], t);
            const fy = lerp(e0[1], e1[1], t);
            flat[k * 2] = hand * fx;
            flat[k * 2 + 1] = fy;
            if (c === 0) {
              grid[k] = torso.grid[edge]!;
              continue;
            }
            if (frontSleeve && (r === 0 || r === snv - 1)) {
              grid[k] = frontSleeve.grid[k]!;
              continue;
            }
            const across = v * 2 - 1;
            const theta = (across * Math.PI) / 2;
            const width = lerp(armhole, wrist, t);
            let p: Vec3;
            if (onBody) {
              const f = armFrame(onBody, drop + t * reach);
              const R = Math.max(width / Math.PI, f.r + 0.012);
              const px = -f.dir[1];
              const py = f.dir[0];
              const ring: Vec3 = [
                f.p[0] + px * R * Math.sin(theta),
                f.p[1] + py * R * Math.sin(theta),
                f.p[2] + side * R * Math.cos(theta),
              ];
              const w = clamp(t / 0.22, 0, 1);
              const e = torso.grid[edge]! * 3;
              const start: Vec3 = [Math.abs(b.pos[e]!), b.pos[e + 1]!, b.pos[e + 2]!];
              p = [
                hand * lerp(start[0] + t * 0.1, ring[0], w),
                lerp(start[1], ring[1], w),
                lerp(start[2] + side * 0.03 * Math.cos(theta), ring[2], w),
              ];
            } else {
              // Same trapezoid as the pattern, swung down towards vertical.
              const a = (66 * Math.PI) / 180;
              const dir: [number, number] = [Math.cos(a), -Math.sin(a)];
              const up: [number, number] = [Math.sin(a), Math.cos(a)];
              const ex = shoulderHalf + dir[0] * sleeveLength - up[0] * wrist * (1 - v);
              const ey = tipY + dir[1] * sleeveLength - up[1] * wrist * (1 - v);
              p = [
                hand * lerp(e0[0], ex, t),
                lerp(e0[1], ey, t) - length + 0.026 * v * (1 - t),
                side * (0.004 + thickness + 0.016 * Math.cos(theta)),
              ];
            }
            grid[k] = b.add(p, thickness / 2 + 0.003);
            if (onBody && reach < sleeveLength) {
              // The cuff is held firmly. Above it a light pull spreads the extra
              // length into ripples, so the sleeve does not slide over the cuff.
              const cuffStart = along - Math.max(cuffCols, 3);
              const cuff = c >= cuffStart;
              if (!cuff && c < along * 0.3) continue;
              const tc = colT(cuffStart);
              const cuffLength = (1 - tc) * sleeveLength;
              const d = cuff ? reach - (1 - t) * sleeveLength : (t / tc) * (reach - cuffLength);
              const f = armFrame(onBody, drop + d);
              holds.push({
                v: grid[k],
                p: [hand * f.p[0], f.p[1], f.p[2]],
                n: [hand * f.dir[0], f.dir[1], 0],
                k: cuff ? 0.3 : 0.05,
              });
            }
          }
        const panel: Panel = {
          id: `sleeve.${hand > 0 ? 'L' : 'R'}.${side > 0 ? 'front' : 'back'}`,
          nu: snu,
          nv: snv,
          grid,
          flat,
          facing: (side * hand) as 1 | -1,
          bend: style.bend,
          material: (_, col) => (cuffCols > 0 && col >= along - cuffCols ? 'rib' : 'shell'),
          ...(cuffCols > 0 && { gatherV: (col: number) => (col > along - cuffCols ? cuffGather : 1) }),
        };
        sleeves.push(panel);
        if (side > 0) frontSleeve = panel;
      }
    }
  }

  // Neck: a ring that starts at centre front and runs around the back.
  const ring: number[] = [];
  const top = (nv - 1) * nu;
  const open = style.neckline === 'collar';
  for (let i = half; i <= half + neckColumns; i++) ring.push(front.grid[top + i]!);
  for (let i = half + neckColumns - 1; i >= half - neckColumns; i--) ring.push(back.grid[top + i]!);
  for (let i = half - neckColumns + 1; i <= half; i++) ring.push(front.grid[top + i]!);
  const arcs = [0];
  const ringFlat: [number, number][] = [];
  for (let i = half; i <= half + neckColumns; i++) ringFlat.push(flatPoint(i, nv - 1, 1));
  for (let i = half + neckColumns - 1; i >= half - neckColumns; i--) ringFlat.push(flatPoint(i, nv - 1, -1));
  for (let i = half - neckColumns + 1; i <= half; i++) ringFlat.push(flatPoint(i, nv - 1, 1));
  for (let i = 1; i < ringFlat.length; i++)
    arcs.push(arcs[i - 1]! + Math.hypot(ringFlat[i]![0] - ringFlat[i - 1]![0], ringFlat[i]![1] - ringFlat[i - 1]![1]));
  const arcTotal = arcs[arcs.length - 1]!;

  const hood = style.neckline === 'hood';
  const stand = hood ? 0.05 : open ? 0.032 : cm(style.ribNeck);
  const standRows = Math.max(2, Math.round(stand / Math.min(cell, 0.013)));
  const fallRows = open ? Math.round(0.065 / cell) + 1 : hood ? Math.round(0.13 / cell) : 0;
  const cnv = standRows + fallRows + 1;
  const cnu = ring.length;
  const cgrid = new Int32Array(cnu * cnv);
  const cflat = new Float64Array(cnu * cnv * 2);
  const neckAxis: [number, number] = onBody ? [0, -0.02] : [0, 0];
  for (let j = 0; j < cnv; j++)
    for (let i = 0; i < cnu; i++) {
      const k = j * cnu + i;
      const around = arcs[i]! / arcTotal;
      const backness = 0.5 - 0.5 * Math.cos(around * Math.PI * 2);
      const fall = open ? 0.065 : hood ? lerp(0.055, 0.2, backness ** 1.5) : 0;
      const h = j <= standRows ? (j / standRows) * stand : stand + ((j - standRows) / fallRows) * fall;
      cflat[k * 2] = arcs[i]!;
      cflat[k * 2 + 1] = h;
      if (j === 0) {
        cgrid[k] = ring[i]!;
        continue;
      }
      if (!open && i === cnu - 1) {
        cgrid[k] = cgrid[j * cnu]!;
        continue;
      }
      const base = ring[i]! * 3;
      const bx = b.pos[base]!;
      const by = b.pos[base + 1]!;
      const bz = b.pos[base + 2]!;
      const dx = bx - neckAxis[0];
      const dz = bz - neckAxis[1];
      const dl = Math.hypot(dx, dz) || 1;
      const up = Math.min(h, stand);
      const down = Math.max(0, h - stand);
      const out = down > 0 ? 0.012 + down * (hood ? 0.5 : 0.55) : -up * 0.12;
      const spread =
        open && down > 0
          ? (around < 0.5 ? 1 : -1) * 0.02 * (1 - Math.min(1, Math.min(around, 1 - around) * 8)) * (down / fall)
          : 0;
      const flatZ = onBody ? 1 : 0.5;
      cgrid[k] = b.add(
        [
          bx + (dx / dl) * out + spread,
          by + up - down * 0.82,
          bz + (dz / dl) * out * flatZ + (onBody ? 0 : Math.sign(dz || 1) * 0.004),
        ],
        thickness / 2 + 0.003 + (down > 0 ? (hood ? 0.014 : 0.009) : 0),
      );
    }
  const collar: Panel = {
    id: 'collar',
    nu: cnu,
    nv: cnv,
    grid: cgrid,
    flat: cflat,
    facing: 1,
    bend: open ? 0.5 : hood ? 0.25 : 0.35,
    material: () => (open || hood ? 'shell' : 'rib'),
    gatherU: (row) =>
      row <= standRows ? lerp(1, open ? 0.94 : 0.86, row / standRows) : lerp(1, hood ? 1.35 : 1.16, (row - standRows) / fallRows),
    ...(fallRows > 0 && { foldRows: [standRows] }),
  };

  // On a hanger there is no body holding front and back apart.
  const pairs: ClothModel['pairs'] = [];
  const link = (p: Panel, q: Panel, gap: (i: number, j: number) => number) => {
    for (let j = 0; j < p.nv; j++)
      for (let i = 0; i < p.nu; i++) {
        const a = p.grid[j * p.nu + i]!;
        const c = q.grid[j * p.nu + i]!;
        if (a !== c) pairs.push({ a, b: c, gap: gap(i, j) });
      }
  };
  const loft = onBody ? 0.002 : 0.02 + thickness * 1.6;
  link(
    front,
    back,
    (i, j) =>
      loft *
      Math.sqrt(Math.max(0, 1 - ((i - half) / half) ** 2)) *
      (j > armpitRow ? lerp(1, 0.35, (j - armpitRow) / armRows) : 1),
  );
  if (!onBody)
    for (let s = 0; s < sleeves.length; s += 2)
      link(
        sleeves[s]!,
        sleeves[s + 1]!,
        (_, j) => (0.022 + thickness * 1.6) * Math.sqrt(Math.max(0, 1 - ((j / armRows) * 2 - 1) ** 2)),
      );

  return {
    model: {
      position: Float64Array.from(b.pos),
      offset: Float64Array.from(b.offset),
      panels: [front, back, ...sleeves, collar],
      pairs,
      holds,
      pinned,
    },
    front,
    back,
    collar,
    sleeves,
    centre: half,
    ribRows,
    armpitRow,
    halfWidthAt,
    rowAt,
    neckColumns,
    length,
  };
}
