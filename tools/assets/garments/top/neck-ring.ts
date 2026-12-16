import type { Panel } from '../../cloth/model.ts';
import { lerp, type SdfGrid, type Vec3 } from '../../core/sdf.ts';
import { add, dot, mixVec, sub, unit } from '../../surface/geo.ts';
import type { Surface } from '../../surface/surface.ts';
import type { TopPlan } from './plan.ts';

/** Points around a neckline. */
export const AROUND = 112;

export interface RingPoint {
  p: Vec3;
  /** Level and pointing away from the neck. */
  out: Vec3;
  /** The way the cloth is heading as it reaches the edge. */
  rise: Vec3;
  light: number;
  free: number;
  /** 0 at centre front, 1 at centre back. */
  back: number;
}

/**
 * The finished neckline, as an even ring that starts at centre front and runs
 * over the wearer's left shoulder. Collars and hoods are built on it rather
 * than simulated, so they are always clean and always stay put.
 */
export function neckRing(s: Surface, plan: TopPlan, front: Panel, back: Panel): RingPoint[] {
  const { half, neckColumns: w, nv, nu } = plan;
  const list: { v: number; inner: number; flat: [number, number] }[] = [];
  const note = (panel: Panel, i: number) => {
    const k = (nv - 1) * nu + i;
    list.push({ v: panel.grid[k]!, inner: panel.grid[k - 2 * nu]!, flat: [panel.flat[k * 2]!, panel.flat[k * 2 + 1]!] });
  };
  for (let i = half; i <= half + w; i++) note(front, i);
  for (let i = half + w - 1; i >= half - w; i--) note(back, i);
  for (let i = half - w + 1; i < half; i++) note(front, i);

  // Spaced by the flat pattern, so every size and body gets the same ring.
  const n = list.length;
  const arc = [0];
  for (let i = 1; i <= n; i++) {
    const [a, b] = [list[i - 1]!.flat, list[i % n]!.flat];
    arc.push(arc[i - 1]! + Math.max(0.0015, Math.hypot(a[0] - b[0], a[1] - b[1])));
  }
  const total = arc[n]!;
  let at = 0;
  let ring = Array.from({ length: AROUND }, (_, k) => {
    const target = (k / AROUND) * total;
    while (arc[at + 1]! < target) at++;
    const t = (target - arc[at]!) / (arc[at + 1]! - arc[at]!);
    const [a, b] = [list[at]!, list[(at + 1) % n]!];
    const p = mixVec(s.point(a.v), s.point(b.v), t);
    const inner = mixVec(s.point(a.inner), s.point(b.inner), t);
    return { p, rise: sub(p, inner), light: lerp(s.light[a.v]!, s.light[b.v]!, t), free: lerp(s.free[a.v]!, s.free[b.v]!, t) };
  });
  const blend = (x: Vec3, y: Vec3, z: Vec3) => mixVec(mixVec(x, z, 0.5), y, 0.5);
  for (let pass = 0; pass < 3; pass++)
    ring = ring.map((r, k) => {
      const [a, b] = [ring[(k + AROUND - 1) % AROUND]!, ring[(k + 1) % AROUND]!];
      return { ...r, p: blend(a.p, r.p, b.p), rise: blend(a.rise, r.rise, b.rise) };
    });
  const centre = ring.reduce<Vec3>((c, r) => add(c, r.p, 1 / AROUND), [0, 0, 0]);
  return ring.map((r, k) => ({
    ...r,
    out: unit([r.p[0] - centre[0], 0, (r.p[2] - centre[2]) * 1.25]),
    rise: unit(r.rise),
    back: 0.5 - 0.5 * Math.cos((k / AROUND) * Math.PI * 2),
  }));
}

export type Clear = (p: Vec3, gap: number) => Vec3;

/** Lifts points clear of the garment and the body they would otherwise sink into. */
export function clearOf(s: Surface, ring: readonly RingPoint[], body?: SdfGrid): Clear {
  const middle = ring[0]!.p;
  const near: number[] = [];
  for (let v = 0; v < s.free.length; v++) if (Math.hypot(...sub(s.point(v), middle)) < 0.3) near.push(v);
  return (p, gap) => {
    let best = -1;
    let least = 0.05 ** 2;
    for (const v of near) {
      const d = (s.x[v * 3]! - p[0]) ** 2 + (s.x[v * 3 + 1]! - p[1]) ** 2 + (s.x[v * 3 + 2]! - p[2]) ** 2;
      if (d < least) [least, best] = [d, v];
    }
    let q = p;
    if (best >= 0) {
      const n = s.normal(best);
      const height = dot(sub(p, s.point(best)), n);
      if (height < gap) q = add(p, n, gap - height);
    }
    if (!body) return q;
    const d = body.sample(...q);
    if (d >= gap) return q;
    const e = 0.004;
    const slope = unit([
      body.sample(q[0] + e, q[1], q[2]) - body.sample(q[0] - e, q[1], q[2]),
      body.sample(q[0], q[1] + e, q[2]) - body.sample(q[0], q[1] - e, q[2]),
      body.sample(q[0], q[1], q[2] + e) - body.sample(q[0], q[1], q[2] - e),
    ]);
    return add(q, slope, gap - d);
  };
}
