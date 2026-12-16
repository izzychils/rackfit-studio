import type { GarmentMeasurements } from '../../../../src/domain/catalog/schema.ts';
import { VertexPool, type ClothModel, type Hold, type Panel } from '../../cloth/model.ts';
import { planTop, type TopPlan } from './plan.ts';
import { cutSleeve } from './sleeve.ts';
import type { Stage } from './stage.ts';
import type { TopStyle } from './style.ts';
import { cutTorso } from './torso.ts';

/** A sewn top, ready to be draped, with what trims need to know about it. */
export interface CutTop {
  model: ClothModel;
  plan: TopPlan;
  front: Panel;
  back: Panel;
  sleeves: Panel[];
}

/** Where the shoulder seam sits when the garment is on a hanger. */
export interface Seat {
  height: (x: number) => number;
  tip: number;
}

export function cutTop(
  m: GarmentMeasurements,
  style: TopStyle,
  cell: number,
  stageFor: (plan: TopPlan) => Stage,
  seat?: Seat,
): CutTop {
  const plan = planTop(m, style, cell);
  const stage = stageFor(plan);
  const pool = new VertexPool();
  const front = cutTorso(plan, style, stage, pool, 1);
  const back = cutTorso(plan, style, stage, pool, -1, front);
  const { nu, nv, half, neckColumns } = plan;
  const top = (nv - 1) * nu;

  // On a hanger the shoulder seam rests along the bar. All else hangs from it.
  const pinned: number[] = [];
  if (seat)
    for (let i = 0; i < nu; i++) {
      const v = front.grid[top + i]!;
      const x = Math.abs(pool.position[v * 3]!);
      if (Math.abs(i - half) < neckColumns + 1 || x > seat.tip) continue;
      pool.position[v * 3 + 1] = seat.height(x) + pool.offset[v]!;
      pool.position[v * 3 + 2] = 0;
      pinned.push(v);
    }

  const holds: Hold[] = [];
  const sleeves =
    plan.sleeve.length > 0
      ? ([1, -1] as const).flatMap((hand) => cutSleeve(plan, style, stage, pool, { front, back }, hand, holds, cell))
      : [];

  // Tape in the neckline and shoulder seams, so neither stretches out of shape.
  const tape = (panel: Panel, from: number, to: number, ease: number) => {
    const loop: number[] = [];
    const rest: number[] = [];
    const at = (i: number) => [panel.flat[(top + i) * 2]!, panel.flat[(top + i) * 2 + 1]!] as const;
    for (let i = from; i <= to; i++) {
      loop.push(panel.grid[top + i]!);
      if (i < to) rest.push(Math.hypot(at(i)[0] - at(i + 1)[0], at(i)[1] - at(i + 1)[1]) * ease);
    }
    return { loop, rest };
  };
  return {
    model: {
      position: Float64Array.from(pool.position),
      offset: Float64Array.from(pool.offset),
      panels: [front, back, ...sleeves],
      holds,
      pinned,
      tapes: [
        tape(front, half - neckColumns, half + neckColumns, 0.97),
        tape(back, half - neckColumns, half + neckColumns, 0.97),
        tape(front, 0, half - neckColumns, 1),
        tape(front, half + neckColumns, nu - 1, 1),
      ],
    },
    plan,
    front,
    back,
    sleeves,
  };
}
