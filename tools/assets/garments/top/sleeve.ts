import type { Hold, Panel, VertexPool } from '../../cloth/model.ts';
import { clamp, lerp, smoothstep, type Vec3 } from '../../core/sdf.ts';
import { cross, unit } from '../../surface/geo.ts';
import { jitter } from '../ellipse.ts';
import type { TopPlan } from './plan.ts';
import type { Stage } from './stage.ts';
import type { TopStyle } from './style.ts';

/**
 * Angle a sleeve leaves the body on the flat pattern, below horizontal. A long
 * sleeve is cut close to a resting arm. A short one stands out, or its hem
 * would fold back under the armpit.
 */
const cutAngle = (length: number) => (lerp(36, 60, smoothstep(0.24, 0.52, length)) * Math.PI) / 180;
/** Extra cloth over the top of the shoulder, which is what rounds it. */
const CAP = 0.009;

/**
 * A sleeve is a tube, sewn from a front and a back half that meet along the
 * top of the arm and underneath it. It grows out of the armhole: its first
 * column of points is the edge of the body panel.
 */
export function cutSleeve(
  plan: TopPlan,
  style: TopStyle,
  stage: Stage,
  pool: VertexPool,
  torso: { front: Panel; back: Panel },
  hand: 1 | -1,
  holds: Hold[],
  cell: number,
): Panel[] {
  const { armRows, armpitRow, shoulderHalf, tipY, thickness } = plan;
  const { length, wrist, cuff, ribCuff } = plan.sleeve;
  const along = Math.max(6, Math.round(length / cell));
  const cuffCols = ribCuff > 0 ? Math.max(4, Math.round(ribCuff / cell)) : 0;
  const nu = along + 1;
  const nv = armRows + 1;
  const angleOfCut = cutAngle(length);
  const d = [Math.cos(angleOfCut), -Math.sin(angleOfCut)] as const;
  const n = [Math.sin(angleOfCut), Math.cos(angleOfCut)] as const;
  const share = ribCuff / length;
  const colT = (c: number) =>
    cuffCols === 0 || c <= along - cuffCols ? (c / (along - cuffCols)) * (1 - share) : 1 - ((along - c) / cuffCols) * share;

  // A cuff stops at the hand. Any extra length gathers above the wrist.
  const reach = Math.min(length, stage.wrist + (ribCuff > 0 ? 0.012 : 0.03));
  const squeezed = reach < length;
  const edgeCol = hand > 0 ? plan.nu - 1 : 0;
  const halves: Panel[] = [];

  for (const side of [1, -1] as const) {
    const body = side > 0 ? torso.front : torso.back;
    const grid = new Int32Array(nu * nv);
    const flat = new Float64Array(nu * nv * 2);
    for (let r = 0; r < nv; r++)
      for (let c = 0; c < nu; c++) {
        const k = r * nu + c;
        const edge = (armpitRow + r) * plan.nu + edgeCol;
        const e0 = [Math.abs(body.flat[edge * 2]!), body.flat[edge * 2 + 1]!] as const;
        const v = r / armRows;
        const t = colT(c);
        const tip = [shoulderHalf + d[0] * length, tipY + d[1] * length] as const;
        const e1 = [tip[0] - n[0] * wrist * (1 - v), tip[1] - n[1] * wrist * (1 - v)] as const;
        const cap = CAP * smoothstep(0.45, 1, v) * Math.sin(Math.PI * clamp(t / 0.32, 0, 1)) ** 1.2;
        flat[k * 2] = hand * (lerp(e0[0], e1[0], t) + n[0] * cap);
        flat[k * 2 + 1] = lerp(e0[1], e1[1], t) + n[1] * cap;
        if (c === 0) {
          grid[k] = body.grid[edge]!;
          continue;
        }
        if (side < 0 && (r === 0 || r === nv - 1)) {
          grid[k] = halves[0]!.grid[k]!;
          continue;
        }
        // How far down the arm this thread sits. The underarm seam starts well
        // below the shoulder, so rows must not all begin at the same height.
        const down = (x: number, y: number) => (x - shoulderHalf) * d[0] + (y - tipY) * d[1];
        const first = down(e0[0], e0[1]);
        const here = down(Math.abs(flat[k * 2]!), flat[k * 2 + 1]!);
        const f = stage.arm(lerp(here, here * (reach / length), clamp((here - first) / (length - first), 0, 1)));

        // Once around the arm: under it at v = 0, over the top at v = 1.
        const angle = (v * 2 - 1) * (Math.PI / 2);
        const width = lerp(plan.armhole, cuffCols > 0 && t > 1 - share ? cuff : wrist, t);
        const R = Math.max(width / Math.PI, f.r + 0.009) * (1 + jitter(k * 3 + hand * 17 + side * 5) * 0.012);
        // Perpendicular to the arm, pointing up and away from the body.
        const square = unit(cross(f.dir, [0, 0, 1]));
        const out: Vec3 = square[0] > 0 ? square : [-square[0], -square[1], -square[2]];
        // The inside of the tube stays by the arm. Spare cloth goes outwards.
        const slack = stage.kind === 'body' ? Math.max(0, R - f.r - 0.012) : 0;
        const flatten = stage.kind === 'body' ? 1 : 0.62;
        const across = R * Math.sin(angle) + slack;
        const ring: Vec3 = [f.p[0] + out[0] * across, f.p[1] + out[1] * across, f.p[2] + side * R * flatten * Math.cos(angle)];
        const start = pool.at(body.grid[edge]!);
        const w = smoothstep(0, 1, clamp((here - first) / 0.1, 0, 1));
        const p: Vec3 = [
          hand * lerp(Math.abs(start[0]) + (here - first) * 0.3, ring[0], w),
          lerp(start[1] - (here - first) * 0.8, ring[1], w),
          lerp(start[2] + side * 0.02 * Math.cos(angle), ring[2], w),
        ];
        grid[k] = pool.add(p, thickness / 2 + 0.0035);
        if (squeezed && c >= along - Math.max(cuffCols, 3)) {
          const at = stage.arm(reach - (1 - t) * length);
          holds.push({
            v: grid[k],
            p: [hand * at.p[0], at.p[1], at.p[2]],
            n: [hand * at.dir[0], at.dir[1], at.dir[2]],
            k: 0.3,
          });
        }
      }
    halves.push({
      id: `sleeve.${hand > 0 ? 'L' : 'R'}.${side > 0 ? 'front' : 'back'}`,
      nu,
      nv,
      grid,
      flat,
      facing: (side * hand) as 1 | -1,
      bend: style.bend,
      material: (_, col) => (cuffCols > 0 && col >= along - cuffCols ? 'rib' : style.contrastSleeves ? 'sleeve' : 'shell'),
      ...(cuffCols > 0 && { gatherV: (col: number) => (col > along - cuffCols ? cuff / wrist : 1) }),
    });
  }
  return halves;
}
