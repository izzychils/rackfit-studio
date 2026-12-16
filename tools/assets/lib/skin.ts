import type { Panel, ClothModel } from './cloth.ts';
import { merge, subtract, type Mesh } from './mesh.ts';
import { clamp, lerp, smoothstep, type Vec3 } from './sdf.ts';

/**
 * Turns settled cloth into render geometry. Every function is a pure function
 * of the cloth state, so running it on two states gives matching topology and
 * the difference between them is a valid morph target.
 */

export interface SurfacePoint {
  p: Vec3;
  n: Vec3;
  /** Unit tangent along u. */
  t: Vec3;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export class Surface {
  readonly model: ClothModel;
  readonly x: Float64Array;
  readonly #normals = new Map<string, Float64Array>();
  readonly #occlusion: Float64Array;

  constructor(model: ClothModel, x: Float64Array) {
    this.model = model;
    this.x = x;
    // Collar normals stay separate so the neck seam reads as a crease.
    const groups = new Map<string, Panel[]>();
    for (const p of model.panels) {
      const key = p.id === 'collar' ? 'collar' : 'body';
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    for (const [key, panels] of groups) this.#normals.set(key, this.#accumulate(panels));
    this.#occlusion = this.#cavity();
  }

  #accumulate(panels: Panel[]): Float64Array {
    const { x } = this;
    const n = new Float64Array(x.length);
    for (const p of panels)
      for (let j = 0; j + 1 < p.nv; j++)
        for (let i = 0; i + 1 < p.nu; i++) {
          const a = p.grid[j * p.nu + i]! * 3;
          const b = p.grid[j * p.nu + i + 1]! * 3;
          const c = p.grid[(j + 1) * p.nu + i + 1]! * 3;
          const d = p.grid[(j + 1) * p.nu + i]! * 3;
          const d1: Vec3 = [x[c]! - x[a]!, x[c + 1]! - x[a + 1]!, x[c + 2]! - x[a + 2]!];
          const d2: Vec3 = [x[d]! - x[b]!, x[d + 1]! - x[b + 1]!, x[d + 2]! - x[b + 2]!];
          const f = cross(d1, d2);
          for (const v of [a, b, c, d]) for (let k = 0; k < 3; k++) n[v + k]! += f[k]! * p.facing;
        }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
      n[i]! /= l;
      n[i + 1]! /= l;
      n[i + 2]! /= l;
    }
    return n;
  }

  /** Darkens folds: how far the surface sits below its surroundings. */
  #cavity(): Float64Array {
    const { x, model } = this;
    const count = x.length / 3;
    const near: Set<number>[] = Array.from({ length: count }, () => new Set());
    for (const p of model.panels)
      for (let j = 0; j < p.nv; j++)
        for (let i = 0; i < p.nu; i++) {
          const a = p.grid[j * p.nu + i]!;
          if (i + 1 < p.nu) {
            const b = p.grid[j * p.nu + i + 1]!;
            near[a]!.add(b);
            near[b]!.add(a);
          }
          if (j + 1 < p.nv) {
            const b = p.grid[(j + 1) * p.nu + i]!;
            near[a]!.add(b);
            near[b]!.add(a);
          }
        }
    const normals = this.#normals.get('body')!;
    const collar = this.#normals.get('collar');
    const out = new Float64Array(count);
    let smooth = x.slice();
    const blur = () => {
      const next = smooth.slice();
      for (let v = 0; v < count; v++) {
        const ns = near[v]!;
        if (ns.size === 0) continue;
        for (let k = 0; k < 3; k++) {
          let s = smooth[v * 3 + k]!;
          for (const w of ns) s += smooth[w * 3 + k]!;
          next[v * 3 + k] = s / (ns.size + 1);
        }
      }
      smooth = next;
    };
    const depth = (v: number) => {
      const useBody = Math.abs(normals[v * 3]!) + Math.abs(normals[v * 3 + 1]!) + Math.abs(normals[v * 3 + 2]!) > 0.1;
      const nn = useBody ? normals : (collar ?? normals);
      let d = 0;
      for (let k = 0; k < 3; k++) d += (smooth[v * 3 + k]! - x[v * 3 + k]!) * nn[v * 3 + k]!;
      return d;
    };
    for (let s = 0; s < 2; s++) blur();
    for (let v = 0; v < count; v++) out[v]! += clamp(depth(v) / 0.0035, -0.6, 1) * 0.45;
    for (let s = 0; s < 10; s++) blur();
    for (let v = 0; v < count; v++) out[v]! += clamp(depth(v) / 0.014, -0.4, 1) * 0.55;
    return out.map((v) => clamp(1 - v * 0.62, 0.36, 1.06));
  }

  occlusion(vertex: number): number {
    return this.#occlusion[vertex]!;
  }

  normal(panel: Panel, vertex: number): Vec3 {
    const n = this.#normals.get(panel.id === 'collar' ? 'collar' : 'body')!;
    return [n[vertex * 3]!, n[vertex * 3 + 1]!, n[vertex * 3 + 2]!];
  }

  /** Bilinear lookup anywhere on a panel, for placing trims. */
  at(panel: Panel, u: number, v: number): SurfacePoint {
    const i = clamp(Math.floor(u), 0, panel.nu - 2);
    const j = clamp(Math.floor(v), 0, panel.nv - 2);
    const tu = clamp(u - i, 0, 1);
    const tv = clamp(v - j, 0, 1);
    const ids = [
      panel.grid[j * panel.nu + i]!,
      panel.grid[j * panel.nu + i + 1]!,
      panel.grid[(j + 1) * panel.nu + i]!,
      panel.grid[(j + 1) * panel.nu + i + 1]!,
    ];
    const w = [(1 - tu) * (1 - tv), tu * (1 - tv), (1 - tu) * tv, tu * tv];
    const p: [number, number, number] = [0, 0, 0];
    const n: [number, number, number] = [0, 0, 0];
    ids.forEach((id, k) => {
      const nn = this.normal(panel, id);
      for (let a = 0; a < 3; a++) {
        p[a]! += this.x[id * 3 + a]! * w[k]!;
        n[a]! += nn[a]! * w[k]!;
      }
    });
    const pa: Vec3 = [this.x[ids[0]! * 3]!, this.x[ids[0]! * 3 + 1]!, this.x[ids[0]! * 3 + 2]!];
    const pb: Vec3 = [this.x[ids[1]! * 3]!, this.x[ids[1]! * 3 + 1]!, this.x[ids[1]! * 3 + 2]!];
    return { p, n: unit(n), t: unit(sub(pb, pa)) };
  }
}

const offsetPoint = (s: SurfacePoint, d: number): Vec3 => [s.p[0] + s.n[0] * d, s.p[1] + s.n[1] * d, s.p[2] + s.n[2] * d];

class Geo {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  vertex(p: Vec3, n: Vec3, uv: readonly [number, number], shade = 1): number {
    this.pos.push(...p);
    this.nor.push(...n);
    this.uv.push(...uv);
    this.col.push(shade, shade, shade);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, a, c, d);
  }
  mesh(): Mesh {
    return {
      position: new Float32Array(this.pos),
      normal: new Float32Array(this.nor),
      uv: new Float32Array(this.uv),
      color: new Float32Array(this.col),
      index: new Uint32Array(this.idx),
    };
  }
}

/** The cloth itself, split by material. */
export function clothParts(s: Surface): Map<string, Mesh> {
  const geos = new Map<string, Geo>();
  const ids = new Map<string, Map<number, number>>();
  for (const p of s.model.panels) {
    const group = p.id === 'collar' ? 'collar' : 'body';
    for (let j = 0; j + 1 < p.nv; j++)
      for (let i = 0; i + 1 < p.nu; i++) {
        const name = p.material(j, i);
        const key = `${name}|${group}`;
        let geo = geos.get(key);
        if (!geo) geos.set(key, (geo = new Geo()));
        let map = ids.get(key);
        if (!map) ids.set(key, (map = new Map()));
        const get = (ii: number, jj: number) => {
          const k = jj * p.nu + ii;
          const v = p.grid[k]!;
          const known = map.get(v);
          if (known !== undefined) return known;
          const id = geo.vertex(
            [s.x[v * 3]!, s.x[v * 3 + 1]!, s.x[v * 3 + 2]!],
            s.normal(p, v),
            [p.flat[k * 2]!, p.flat[k * 2 + 1]!],
            s.occlusion(v),
          );
          map.set(v, id);
          return id;
        };
        const [a, b, c, d] = [get(i, j), get(i + 1, j), get(i + 1, j + 1), get(i, j + 1)];
        if (p.facing > 0) geo.quad(a, b, c, d);
        else geo.quad(a, d, c, b);
      }
  }
  const out = new Map<string, Mesh>();
  for (const [key, geo] of geos) {
    const name = key.split('|')[0]!;
    const existing = out.get(name);
    out.set(name, existing ? merge([existing, geo.mesh()]) : geo.mesh());
  }
  return out;
}

/** Turns an open edge inward so cloth has visible thickness. */
export function facing(s: Surface, panel: Panel, edge: 'bottom' | 'end', thickness: number, depth = 2): Mesh {
  const g = new Geo();
  const count = edge === 'bottom' ? panel.nu : panel.nv;
  const at = (k: number, d: number) => (edge === 'bottom' ? s.at(panel, k, d) : s.at(panel, panel.nu - 1 - d, k));
  for (let k = 0; k < count; k++) {
    const e = at(k, 0);
    const inner = at(k, depth);
    const n: Vec3 = [-e.n[0], -e.n[1], -e.n[2]];
    const uv = (d: number): [number, number] => [k * 0.015, d * 0.015];
    g.vertex(e.p, e.n, uv(0), 0.9);
    g.vertex(offsetPoint(e, -thickness), n, uv(0.4), 0.7);
    g.vertex(offsetPoint(inner, -thickness), n, uv(depth), 0.42);
  }
  for (let k = 0; k + 1 < count; k++)
    for (let r = 0; r < 2; r++) g.quad(k * 3 + r, (k + 1) * 3 + r, (k + 1) * 3 + r + 1, k * 3 + r + 1);
  return g.mesh();
}

/**
 * A raised patch that follows the cloth: pockets, plackets, zip tape, welts.
 * `map` gives panel coordinates for (a, b) in the unit square.
 */
export function patch(
  s: Surface,
  panel: Panel,
  map: (a: number, b: number) => readonly [u: number, v: number],
  na: number,
  nb: number,
  height: number,
  opts: { open?: 'top'; puff?: number; shade?: number } = {},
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
      const lift = rim && !(opts.open === 'top' && j > nb && i >= 0 && i <= na) ? -0.0015 : height + dome;
      const [fu, fv] = [panel.flat[0]! + u * 0.015, v * 0.015];
      const edge = smoothstep(0, 0.12, Math.min(a, 1 - a, b, 1 - b) + 0.04);
      line.push(
        g.vertex(
          offsetPoint(q, lift),
          q.n,
          [fu, fv],
          shade *
            (rim ? 0.45 : lerp(0.8, 1, edge)) *
            s.occlusion(panel.grid[clamp(Math.round(v), 0, panel.nv - 1) * panel.nu + clamp(Math.round(u), 0, panel.nu - 1)]!),
        ),
      );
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

/** A flat disc, oriented to the cloth. */
export function button(s: Surface, panel: Panel, u: number, v: number, radius: number, height: number): Mesh {
  const g = new Geo();
  const q = s.at(panel, u, v);
  const t = q.t;
  const bi = unit(cross(q.n, t));
  const sides = 14;
  const ringAt = (r: number, h: number, tilt: number, shade: number) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const out: Vec3 = [t[0] * c + bi[0] * sn, t[1] * c + bi[1] * sn, t[2] * c + bi[2] * sn];
      const p = offsetPoint(q, h);
      const n = unit([q.n[0] + out[0] * tilt, q.n[1] + out[1] * tilt, q.n[2] + out[2] * tilt]);
      return g.vertex([p[0] + out[0] * r, p[1] + out[1] * r, p[2] + out[2] * r], n, [c, sn], shade);
    });
  const rings = [
    ringAt(radius, 0, 1.5, 0.5),
    ringAt(radius, height * 0.8, 1, 0.9),
    ringAt(radius * 0.85, height, 0.3, 1),
    ringAt(radius * 0.6, height * 0.72, -0.2, 0.8),
  ];
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < sides; i++)
      g.quad(rings[r]![i]!, rings[r]![(i + 1) % sides]!, rings[r + 1]![(i + 1) % sides]!, rings[r + 1]![i]!);
  const centre = g.vertex(offsetPoint(q, height * 0.7), q.n, [0, 0], 0.85);
  for (let i = 0; i < sides; i++) g.idx.push(rings[3]![i]!, rings[3]![(i + 1) % sides]!, centre);
  return g.mesh();
}

/** Swept tube through free points, e.g. a drawcord. */
export function tube(points: Vec3[], radius: number, shade = 1, sides = 7): Mesh {
  const g = new Geo();
  let prevN: Vec3 = [0, 0, 1];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const t = unit(sub(b, a));
    const bi = unit(cross(t, prevN));
    const n = unit(cross(bi, t));
    prevN = n;
    for (let k = 0; k < sides; k++) {
      const q = (k / sides) * Math.PI * 2;
      const o: Vec3 = [
        n[0] * Math.cos(q) + bi[0] * Math.sin(q),
        n[1] * Math.cos(q) + bi[1] * Math.sin(q),
        n[2] * Math.cos(q) + bi[2] * Math.sin(q),
      ];
      g.vertex([p[0] + o[0] * radius, p[1] + o[1] * radius, p[2] + o[2] * radius], o, [k / sides, i * 0.2], shade);
    }
  });
  for (let i = 0; i + 1 < points.length; i++)
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      g.quad(i * sides + k, i * sides + k1, (i + 1) * sides + k1, (i + 1) * sides + k);
    }
  return g.mesh();
}

export type Parts = Map<string, Mesh>;

export function addPart(parts: Parts, name: string, mesh: Mesh): void {
  const existing = parts.get(name);
  parts.set(name, existing ? merge([existing, mesh]) : mesh);
}

/** Attaches morph targets computed as differences between two skins. */
export function withTargets(base: Parts, targets: { name: string; parts: Parts; gain: number }[]): Parts {
  const out: Parts = new Map();
  for (const [name, mesh] of base) {
    out.set(name, {
      ...mesh,
      targets: targets.map((t) => {
        const other = t.parts.get(name);
        if (!other || other.position.length !== mesh.position.length)
          throw new Error(`Morph target ${t.name} changed topology of ${name}`);
        const scale = (d: Float32Array) => (t.gain === 1 ? d : d.map((v) => v * t.gain));
        return {
          name: t.name,
          position: scale(subtract(other.position, mesh.position)),
          normal: scale(subtract(other.normal, mesh.normal)),
        };
      }),
    });
  }
  return out;
}
