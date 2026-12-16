import type { Body } from '../../body/index.ts';
import type { Collider } from '../../cloth/colliders.ts';
import { clamp, lerp, roundCone, smoothstep, type Vec3 } from '../../core/sdf.ts';
import { depthFor } from '../ellipse.ts';
import type { TopPlan } from './plan.ts';

/**
 * What a top is put on. Both a mannequin and a hanger answer the same
 * questions, so one set of patterns can be dressed on either.
 */
export interface Stage {
  kind: 'body' | 'hanger';
  /** Height of the highest shoulder point. */
  top: number;
  /** Half-width and half-depth of the cloth tube at a height above the hem. */
  ring: (y: number) => { a: number; b: number; z: number };
  /** Centre line of the left arm (x > 0) at a distance from the shoulder tip. */
  arm: (d: number) => { p: Vec3; r: number; dir: Vec3 };
  /** Distance from the shoulder tip to the wrist. */
  wrist: number;
  neck: { z: number; depth: number };
}

export const HANGER_HALF_WIDTH = 0.205;

/** Height of the hanger's wooden bar, from the hook outwards. */
const barHeight = (x: number, tip: number) => -0.004 - 0.05 * smoothstep(0, 1, x / tip) ** 1.1;

export function onBody(body: Body, plan: TopPlan): Stage {
  const { y: mark } = body.skeleton;
  const top = mark.neck + 0.02;
  const { points, radii } = body.armLine;
  const drop = Math.max(0, plan.shoulderHalf - points[0]![0] - 0.02) + 0.01;
  const arm = (d: number) => {
    let rest = Math.max(0, d + drop);
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (rest > l && i + 2 < points.length) {
        rest -= l;
        continue;
      }
      const t = rest / l;
      const at = (k: 0 | 1 | 2) => lerp(a[k], b[k], t);
      return {
        p: [at(0), at(1), at(2)] as Vec3,
        r: lerp(radii[i]!, radii[i + 1]!, clamp(t, 0, 1)),
        dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l] as Vec3,
      };
    }
    throw new Error('unreachable');
  };
  const armInner = (h: number) => {
    const [s, , w] = points;
    const t = clamp((s![1] - h) / (s![1] - w![1]), 0, 1);
    return lerp(s![0], w![0], t) - lerp(radii[0]!, radii[2]!, t);
  };
  return {
    kind: 'body',
    top,
    ring: (y) => {
      const around = plan.halfWidthAt(Math.min(y, plan.armpitY)) * 4;
      const free = (around / (2 * Math.PI)) * 1.14;
      // The tube starts between the arms. Extra cloth goes front and back.
      const a = Math.min(free, armInner(top - plan.length + y) - 0.014);
      return { a, b: depthFor(a, around), z: 0.004 };
    },
    arm,
    wrist: body.armLine.wrist - drop,
    neck: { z: 0.004, depth: 0.072 },
  };
}

/** A hanger, with a slim form inside so the cloth keeps some volume. */
export function onHanger(plan: TopPlan): Stage {
  const lean = (9 * Math.PI) / 180;
  const dir: Vec3 = [Math.sin(lean), -Math.cos(lean), 0.03];
  const width = plan.halfChest;
  return {
    kind: 'hanger',
    top: 0,
    ring: (y) => {
      const around = plan.halfWidthAt(Math.min(y, plan.armpitY)) * 4;
      const a = (around / 4) * 0.93;
      return { a, b: depthFor(a, around), z: 0 };
    },
    arm: (d) => {
      const x = Math.max(plan.shoulderHalf, width * 0.9) + 0.012;
      return {
        p: [x + dir[0] * d, plan.tipY - plan.length - 0.02 + dir[1] * d, dir[2] * d],
        r: 0.02,
        dir,
      };
    },
    wrist: Infinity,
    neck: { z: 0, depth: 0.05 },
  };
}

/** The wooden bar, and the invisible form that hangs beneath it. */
export function hangerColliders(plan: TopPlan): { bar: Collider; form: Collider; seat: (x: number) => number; tip: number } {
  const tip = Math.min(HANGER_HALF_WIDTH, plan.shoulderHalf - 0.012);
  const steps = 6;
  const bones = Array.from({ length: steps }, (_, i) => {
    const [x0, x1] = [(i / steps) * tip, ((i + 1) / steps) * tip];
    return roundCone([x0, barHeight(x0, tip), 0], [x1, barHeight(x1, tip), 0.003], 0.012, 0.0125);
  });
  const bar: Collider = {
    distance: (x, y, z) => {
      let d = Infinity;
      for (const b of bones) d = Math.min(d, b(Math.abs(x), y, z));
      return d;
    },
    friction: 0.5,
    maxPush: 0.02,
  };
  const width = plan.halfChest * 0.72;
  const depth = 0.045 + plan.thickness * 2.5;
  const form: Collider = {
    distance: (x, y, z) => {
      const fade = smoothstep(-0.05, -0.2, y);
      const [a, b] = [width * lerp(0.5, 1, fade), depth * lerp(0.55, 1, fade)];
      if (y > -0.03) return 1;
      return (Math.hypot(x / a, z / b) - 1) * b;
    },
    normal: (x, _y, z) => [x / width ** 2, 0, z / depth ** 2],
    friction: 0.04,
    maxPush: 0.002,
  };
  return { bar, form, seat: (x) => barHeight(x, tip) + 0.0122, tip };
}
