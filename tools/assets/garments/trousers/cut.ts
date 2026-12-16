import type { Body } from '../../body/index.ts';
import { VertexPool, type ClothModel, type Hold, type Panel } from '../../cloth/model.ts';
import { clamp, lerp, smoothstep, type Vec3 } from '../../core/sdf.ts';
import { depthFor, ellipseLength, jitter } from '../ellipse.ts';
import type { TrouserPlan } from './plan.ts';
import type { TrouserStyle } from './style.ts';

/** Front-left, back-left, front-right, back-right. */
export type LegPanels = [Panel, Panel, Panel, Panel];

export interface CutTrousers {
  model: ClothModel;
  plan: TrouserPlan;
  panels: LegPanels;
}

/** Four panels, welded along the outseams, inseams and the centre seam. */
export function cutTrousers(plan: TrouserPlan, style: TrouserStyle, body: Body | undefined): CutTrousers {
  const { nu, nv, half, legRows, ribRows, inseam, waistY, thickness } = plan;
  const pool = new VertexPool();
  const rise = body ? body.skeleton.y.crotch - 0.012 - inseam : -waistY;
  const leg = body?.legLine.points;

  const place = (i: number, j: number, hand: 1 | -1, side: 1 | -1): Vec3 => {
    const y = plan.rowY(j);
    const [outer, inner] = plan.edges(y);
    const u = i / half;
    const wy = y + rise;
    const wobble = 1 + jitter(i * 13 + j * 101 + hand * 7 + side * 3) * 0.008;

    // A tube around one leg below the crotch, around both hips above it.
    let cx: number;
    let cz: number;
    if (leg) {
      let k = 0;
      while (k + 2 < leg.length && leg[k + 1]![1] > wy) k++;
      const t = clamp((wy - leg[k]![1]) / (leg[k + 1]![1] - leg[k]![1]), 0, 1);
      cx = lerp(leg[k]![0], leg[k + 1]![0], t);
      cz = lerp(leg[k]![2], leg[k + 1]![2], t);
    } else {
      cx = lerp(0.098, plan.edges(inseam)[0] * 0.5, smoothstep(0, inseam, y));
      cz = 0;
    }
    const around = (outer - inner) * 2;
    const gap = body ? 0.006 : 0.008;
    // Legs may be wider than the space between them. Spare cloth goes front and back.
    const free = around / (2 * Math.PI);
    const a = Math.min(free * (body ? 1 : 1.3), cx - gap);
    const b = depthFor(a, around);
    const angle = u * Math.PI;
    const tube: Vec3 = [cx + a * Math.cos(angle) * wobble, wy, cz + side * b * Math.sin(angle) * wobble];

    const ratio = body ? 0.78 : 0.3;
    const ax = (4 * Math.max(outer, 0.01)) / ellipseLength(1, ratio);
    const q = (u * Math.PI) / 2;
    const hips: Vec3 = [ax * Math.cos(q), wy, -0.002 + side * ax * ratio * Math.sin(q)];
    const w = smoothstep(inseam - 0.03, inseam + 0.1, y);
    const sag = 0.02 * u * (1 - w) * smoothstep(inseam - 0.1, inseam, y);
    return [hand * lerp(tube[0], hips[0], w), wy - sag, lerp(tube[2], hips[2], w)];
  };

  const make = (hand: 1 | -1, side: 1 | -1, outseam?: Panel, centre?: Panel): Panel => {
    const grid = new Int32Array(nu * nv);
    const flat = new Float64Array(nu * nv * 2);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * nu + i;
        const [outer, inner] = plan.edges(plan.rowY(j));
        flat[k * 2] = hand * lerp(outer, inner, i / half);
        flat[k * 2 + 1] = plan.rowY(j);
        const inseamWeld = i === nu - 1 && j <= legRows;
        const centreWeld = i === nu - 1 && j >= legRows;
        if (outseam && (i === 0 || inseamWeld)) grid[k] = outseam.grid[k]!;
        else if (centre && centreWeld) grid[k] = centre.grid[k]!;
        else grid[k] = pool.add(place(i, j, hand, side), thickness / 2 + 0.0035);
      }
    return {
      id: `${side > 0 ? 'front' : 'back'}.${hand > 0 ? 'L' : 'R'}`,
      nu,
      nv,
      grid,
      flat,
      facing: (-side * hand) as 1 | -1,
      bend: style.bend,
      material: (row) => (row < ribRows ? 'rib' : 'shell'),
      ...(ribRows > 0 && { gatherU: (row: number) => (row < ribRows ? plan.ribGather : 1) }),
    };
  };
  const fl = make(1, 1);
  const bl = make(1, -1, fl);
  const fr = make(-1, 1, undefined, fl);
  const br = make(-1, -1, fr, bl);
  // The crotch point is where all four panels meet.
  const meet = legRows * nu + nu - 1;
  for (const p of [bl, fr, br]) p.grid[meet] = fl.grid[meet]!;

  const holds: Hold[] = [];
  const pinned: number[] = [];
  const ankle = body ? 0.075 * body.skeleton.scale : 0;
  for (const p of [fl, bl, fr, br]) {
    for (let j = nv - 4; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const v = p.grid[j * nu + i]!;
        // Worn as if belted: the waistband stays where the waistband goes.
        if (body) holds.push({ v, p: [0, plan.rowY(j) + rise, 0], n: [0, 1, 0], k: 0.3 });
        else if (j === nv - 1) pinned.push(v);
      }
    // A ribbed cuff grips above the ankle. Spare length blouses over it.
    if (body && ribRows > 0)
      for (let j = 0; j <= ribRows; j++)
        for (let i = 0; i < nu; i++)
          holds.push({ v: p.grid[j * nu + i]!, p: [0, Math.max(ankle, rise) + plan.rowY(j), 0], n: [0, 1, 0], k: 0.25 });
  }

  const edge = (p: Panel) => {
    const loop = Array.from({ length: nu }, (_, i) => p.grid[(nv - 1) * nu + i]!);
    const rest = Array.from({ length: nu - 1 }, () => (plan.widthAt(waistY) / half) * 0.985);
    return { loop, rest };
  };
  return {
    model: {
      position: Float64Array.from(pool.position),
      offset: Float64Array.from(pool.offset),
      panels: [fl, bl, fr, br],
      holds,
      pinned,
      tapes: [fl, bl, fr, br].map(edge),
    },
    plan,
    panels: [fl, bl, fr, br],
  };
}
