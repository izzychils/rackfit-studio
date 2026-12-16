import type { Panel } from '../cloth/model.ts';
import type { Mesh } from '../core/mesh.ts';
import { clamp, lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { add, cross, Geo, sub, unit } from './geo.ts';
import type { Surface, SurfacePoint } from './surface.ts';

type Map2 = (a: number, b: number) => readonly [u: number, v: number];

const lift = (s: SurfacePoint, d: number): Vec3 => add(s.p, s.n, d);

export type Spot = readonly [u: number, v: number];

/**
 * Turns an open edge inward so cloth has visible thickness. `edge` runs along
 * the opening and `inner` along the cloth beside it, point for point.
 */
export function turnedEdge(s: Surface, panel: Panel, edge: readonly Spot[], inner: readonly Spot[], thickness: number): Mesh {
  const g = new Geo();
  let along = 0;
  const rims = edge.map(([u, v]) => s.at(panel, u, v));
  const insides = inner.map(([u, v]) => s.at(panel, u, v));
  rims.forEach((e, k) => {
    const i = insides[k]!;
    if (k > 0) along += Math.hypot(...sub(e.p, rims[k - 1]!.p));
    const out = unit(sub(e.p, i.p));
    const back: Vec3 = [-e.n[0], -e.n[1], -e.n[2]];
    const uv = (d: number): [number, number] => [along, d];
    // A rounded lip: the fold catches light the way a pressed hem does.
    g.vertex(e.p, e.n, uv(0), e.light, e.free);
    g.vertex(add(lift(e, -thickness * 0.5), out, thickness * 0.42), out, uv(0.003), e.light * 0.94, e.free);
    g.vertex(lift(e, -thickness), back, uv(0.006), e.light * 0.6, e.free);
    g.vertex(lift(i, -thickness), back, uv(0.03), 0.32, i.free);
  });
  // Wind so the lip faces out, whichever way round the edge was given.
  const [a0, b0] = [rims[0]!, rims[1]!];
  const way = cross(sub(b0.p, a0.p), sub(a0.p, insides[0]!.p));
  const flip = way[0] * a0.n[0] + way[1] * a0.n[1] + way[2] * a0.n[2] > 0;
  for (let k = 0; k + 1 < edge.length; k++)
    for (let r = 0; r < 3; r++) {
      const [a, b, c, d] = [k * 4 + r, (k + 1) * 4 + r, (k + 1) * 4 + r + 1, k * 4 + r + 1];
      if (flip) g.quad(a, b, c, d);
      else g.quad(a, d, c, b);
    }
  return g.mesh();
}

/** Grid points along one edge of a panel, and the row beside it. */
export function panelEdge(
  panel: Panel,
  edge: 'bottom' | 'end' | 'left' | 'right',
  from = 0,
  depth = 2,
): [edge: Spot[], inner: Spot[]] {
  const count = edge === 'bottom' ? panel.nu : panel.nv;
  const spots = (d: number) =>
    Array.from({ length: count - from }, (_, i): Spot => {
      const k = i + from;
      if (edge === 'bottom') return [k, d];
      return [edge === 'left' ? d : panel.nu - 1 - d, k];
    });
  return [spots(0), spots(depth)];
}

/** Evenly spaced panel coordinates from one spot to another. */
export const spotLine = (from: Spot, to: Spot, steps: number): Spot[] =>
  Array.from({ length: steps + 1 }, (_, i) => [lerp(from[0], to[0], i / steps), lerp(from[1], to[1], i / steps)] as const);

/**
 * A raised patch that follows the cloth: pockets, plackets, zip tape, welts.
 * `map` gives panel coordinates for (a, b) in the unit square.
 */
export function patch(
  s: Surface,
  panel: Panel,
  map: Map2,
  na: number,
  nb: number,
  height: number,
  opts: { open?: 'top'; puff?: number; shade?: number; uv?: Map2 } = {},
): Mesh {
  const g = new Geo();
  const { puff = 0, shade = 1 } = opts;
  const grid: number[][] = [];
  for (let j = -1; j <= nb + 1; j++) {
    const line: number[] = [];
    for (let i = -1; i <= na + 1; i++) {
      const a = clamp(i / na, 0, 1);
      const b = clamp(j / nb, 0, 1);
      const rim = i < 0 || i > na || j < 0 || j > nb;
      const [u, v] = map(a, b);
      const q = s.at(panel, u, v);
      const dome = puff * Math.min(1, 4 * a * (1 - a)) * Math.min(1, 4 * b * (1 - b));
      const open = opts.open === 'top' && j > nb && i >= 0 && i <= na;
      const rise = rim && !open ? -0.0015 : height + dome;
      const i0 = clamp(Math.round(v), 0, panel.nv - 1) * panel.nu + clamp(Math.round(u), 0, panel.nu - 1);
      const uv = opts.uv?.(a, b) ?? ([panel.flat[i0 * 2]!, panel.flat[i0 * 2 + 1]!] as const);
      const edge = smoothstep(0, 0.12, Math.min(a, 1 - a, b, 1 - b) + 0.05);
      line.push(g.vertex(lift(q, rise), q.n, uv, shade * (rim ? 0.4 : lerp(0.84, 1, edge)) * q.light, q.free));
    }
    grid.push(line);
  }
  for (let j = 0; j + 1 < grid.length; j++)
    for (let i = 0; i + 1 < grid[j]!.length; i++) {
      const [a, b, c, d] = [grid[j]![i]!, grid[j]![i + 1]!, grid[j + 1]![i + 1]!, grid[j + 1]![i]!];
      if (panel.facing > 0) g.quad(a, b, c, d);
      else g.quad(a, d, c, b);
    }
  return g.mesh();
}

/**
 * A row of topstitching. UVs run along the thread in metres, and the app's
 * shader cuts the ribbon into stitches.
 */
export function stitches(s: Surface, panel: Panel, path: readonly (readonly [number, number])[], height = 0.0007): Mesh {
  const g = new Geo();
  const points = path.map(([u, v]) => s.at(panel, u, v));
  let along = 0;
  points.forEach((q, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const side = unit(cross(unit(sub(b.p, a.p)), q.n));
    if (i > 0) along += Math.hypot(...sub(q.p, points[i - 1]!.p));
    for (const k of [-1, 1]) g.vertex(add(lift(q, height), side, k * 0.00062), q.n, [along, k], q.light, q.free);
  });
  for (let i = 0; i + 1 < points.length; i++) g.quad(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  return g.mesh();
}

/** A sewn-through button, oriented to the cloth. */
export function button(s: Surface, panel: Panel, u: number, v: number, radius: number, height: number): Mesh {
  const g = new Geo();
  const q = s.at(panel, u, v);
  const t = q.t;
  const bi = unit(cross(q.n, t));
  const sides = 18;
  const ring = (r: number, h: number, tilt: number, light: number) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      const out: Vec3 = [t[0] * c + bi[0] * sn, t[1] * c + bi[1] * sn, t[2] * c + bi[2] * sn];
      const n = unit([q.n[0] + out[0] * tilt, q.n[1] + out[1] * tilt, q.n[2] + out[2] * tilt]);
      return g.vertex(add(lift(q, h), out, r), n, [c * r, sn * r], light, q.free);
    });
  const rings = [
    ring(radius, 0, 1.5, 0.45),
    ring(radius, height * 0.75, 1, 0.9),
    ring(radius * 0.86, height, 0.3, 1),
    ring(radius * 0.62, height * 0.74, -0.35, 0.78),
  ];
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < sides; i++)
      g.quad(rings[r]![i]!, rings[r]![(i + 1) % sides]!, rings[r + 1]![(i + 1) % sides]!, rings[r + 1]![i]!);
  const centre = g.vertex(lift(q, height * 0.74), q.n, [0, 0], 0.85, q.free);
  for (let i = 0; i < sides; i++) g.idx.push(rings[3]![i]!, rings[3]![(i + 1) % sides]!, centre);
  return g.mesh();
}

/** Swept tube through free points, e.g. a drawcord. */
export function tube(points: readonly Vec3[], radius: number, light = 1, sides = 8, free = 0): Mesh {
  const g = new Geo();
  let side: Vec3 = [0, 0, 1];
  let along = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    if (i > 0) along += Math.hypot(...sub(p, points[i - 1]!));
    const t = unit(sub(b, a));
    const bi = unit(cross(t, side));
    const n = unit(cross(bi, t));
    side = n;
    for (let k = 0; k < sides; k++) {
      const q = (k / sides) * Math.PI * 2;
      const o: Vec3 = add([n[0] * Math.cos(q), n[1] * Math.cos(q), n[2] * Math.cos(q)], bi, Math.sin(q));
      g.vertex(add(p, o, radius), o, [(k / sides) * radius * 6, along], light, free);
    }
  });
  for (let i = 0; i + 1 < points.length; i++)
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      g.quad(i * sides + k, i * sides + k1, (i + 1) * sides + k1, (i + 1) * sides + k);
    }
  return g.mesh();
}
