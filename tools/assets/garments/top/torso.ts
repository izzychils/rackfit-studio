import type { Panel, VertexPool } from '../../cloth/model.ts';
import { lerp, smoothstep, type Vec3 } from '../../core/sdf.ts';
import { jitter } from '../ellipse.ts';
import type { TopPlan } from './plan.ts';
import type { Stage } from './stage.ts';
import type { TopStyle } from './style.ts';

/** How far above its resting place a garment starts, in metres. */
const LIFT = 0.045;

/** Starting place of a front (side 1) or back (side -1) grid point. */
function place(plan: TopPlan, stage: Stage, i: number, j: number, side: 1 | -1): Vec3 {
  const u = (i - plan.half) / plan.half;
  const [, fy] = plan.flat(i, j, side);
  const lift = stage.kind === 'body' ? LIFT : 0.012;
  const phi = (u * Math.PI) / 2;
  const ring = stage.ring(Math.min(fy, plan.armpitY));
  const wobble = 1 + jitter(i * 7 + j * 131 + (side > 0 ? 0 : 977)) * 0.006;
  const low: Vec3 = [ring.a * Math.sin(phi) * wobble, 0, ring.z + side * ring.b * Math.cos(phi) * wobble];
  const y = stage.top - plan.length + fy;
  if (j <= plan.armpitRow) return [low[0], y + lift * smoothstep(0.5, 1, j / plan.armpitRow), low[2]];

  const t = (j - plan.armpitRow) / plan.armRows;
  const ax = Math.abs(u) * plan.shoulderHalf;
  let top: Vec3;
  if (ax <= plan.neckHalf) {
    const a = ((ax / plan.neckHalf) * Math.PI) / 2;
    top = [Math.sign(u) * plan.neckHalf * Math.sin(a), 0, stage.neck.z + side * stage.neck.depth * Math.cos(a)];
  } else top = [u * plan.shoulderHalf, 0, stage.neck.z];
  // Start clear of the body and above it, so the garment is lowered on.
  const e = t ** 5;
  return [lerp(low[0], top[0], t), y + lift, lerp(low[2] * (stage.kind === 'body' ? 1.08 : 1), top[2], e)];
}

export function cutTorso(plan: TopPlan, style: TopStyle, stage: Stage, pool: VertexPool, side: 1 | -1, front?: Panel): Panel {
  const { nu, nv, half, armpitRow, neckColumns, ribRows } = plan;
  const grid = new Int32Array(nu * nv);
  const flat = new Float64Array(nu * nv * 2);
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const k = j * nu + i;
      flat.set(plan.flat(i, j, side), k * 2);
      const sideSeam = (i === 0 || i === nu - 1) && j <= armpitRow;
      const shoulderSeam = j === nv - 1 && Math.abs(i - half) >= neckColumns;
      grid[k] =
        front && (sideSeam || shoulderSeam)
          ? front.grid[k]!
          : pool.add(place(plan, stage, i, j, side), plan.thickness / 2 + 0.0035);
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
    ...(ribRows > 0 && { gatherU: (row: number) => (row < ribRows ? plan.hemGather : 1) }),
  };
}
