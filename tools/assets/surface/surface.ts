import { quadsOf, type ClothModel, type Panel } from '../cloth/model.ts';
import { merge, subtract, type Mesh } from '../core/mesh.ts';
import { clamp, type Vec3 } from '../core/sdf.ts';
import { cross, Geo, sub, unit, type Parts } from './geo.ts';
import { ambientLight } from './occlusion.ts';
import { diffuse, smoothCloth } from './smooth.ts';

/**
 * Settled cloth, ready to be skinned. Everything here is a pure function of the
 * cloth state, so running it on two states gives matching topology and the
 * difference between them is a valid morph target.
 */

export interface SurfacePoint {
  p: Vec3;
  n: Vec3;
  /** Unit tangent along u. */
  t: Vec3;
  light: number;
  free: number;
}

export interface SurfaceOptions {
  /** How freely a point can move in a breeze, 0 to 1. */
  freedom: (p: Vec3) => number;
  /** What else blocks light, such as the body inside. */
  solid?: (x: number, y: number, z: number) => boolean;
  /** For blend shapes, which move the cloth and keep its light. */
  unlit?: boolean;
  /** Padding between stitched lines: distance between them, and how far it rises. */
  quilt?: { pitch: number; rise: number; from: number; to: number };
}

export class Surface {
  readonly model: ClothModel;
  readonly x: Float64Array;
  readonly quads: Uint32Array;
  readonly normals: Float64Array;
  readonly light: Float64Array;
  readonly free: Float64Array;

  constructor(model: ClothModel, settled: Float64Array, options: SurfaceOptions) {
    this.model = model;
    this.quads = quadsOf(model.panels);
    this.x = smoothCloth(settled, this.quads);
    this.normals = this.#accumulate();
    if (options.quilt) {
      this.#pad(options.quilt);
      this.normals = this.#accumulate();
    }
    const raw = options.unlit ? null : ambientLight(this.x, this.normals, this.quads, options.solid);
    this.light = raw
      ? diffuse(raw, this.quads, 2).map((v) => clamp(0.12 + v * 0.94, 0.25, 1))
      : new Float64Array(this.x.length / 3).fill(1);
    this.free = new Float64Array(this.x.length / 3).map((_, v) => clamp(options.freedom(this.point(v)), 0, 1));
  }

  point(v: number): Vec3 {
    return [this.x[v * 3]!, this.x[v * 3 + 1]!, this.x[v * 3 + 2]!];
  }

  normal(v: number): Vec3 {
    return [this.normals[v * 3]!, this.normals[v * 3 + 1]!, this.normals[v * 3 + 2]!];
  }

  #accumulate(): Float64Array {
    const { x, quads } = this;
    const n = new Float64Array(x.length);
    for (let f = 0; f < quads.length; f += 4) {
      const [a, b, c, d] = [quads[f]!, quads[f + 1]!, quads[f + 2]!, quads[f + 3]!];
      const area = cross(sub(this.point(c), this.point(a)), sub(this.point(d), this.point(b)));
      for (const v of [a, b, c, d]) for (let k = 0; k < 3; k++) n[v * 3 + k]! += area[k]!;
    }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
      for (let k = 0; k < 3; k++) n[i + k]! /= l;
    }
    return n;
  }

  /** Swells the cloth between horizontal rows of stitching. */
  #pad({ pitch, rise, from, to }: NonNullable<SurfaceOptions['quilt']>): void {
    const done = new Set<number>();
    for (const p of this.model.panels) {
      const sleeve = p.id.startsWith('sleeve');
      for (let k = 0; k < p.grid.length; k++) {
        const v = p.grid[k]!;
        if (done.has(v) || p.material(Math.min(p.nv - 2, (k / p.nu) | 0), Math.min(p.nu - 2, k % p.nu)) !== 'shell') continue;
        done.add(v);
        // Rows run around the body, and around the arm on a sleeve.
        const along = sleeve ? Math.hypot(this.x[v * 3]!, this.x[v * 3 + 1]!, this.x[v * 3 + 2]!) : p.flat[k * 2 + 1]!;
        if (!sleeve && (along < from || along > to)) continue;
        const lift = rise * Math.sqrt(Math.abs(Math.sin((along / pitch) * Math.PI)));
        for (let c = 0; c < 3; c++) this.x[v * 3 + c]! += this.normals[v * 3 + c]! * lift;
      }
    }
  }

  /** Bilinear lookup anywhere on a panel, for placing trims. */
  at(panel: Panel, u: number, v: number): SurfacePoint {
    const i = clamp(Math.floor(u), 0, panel.nu - 2);
    const j = clamp(Math.floor(v), 0, panel.nv - 2);
    const tu = clamp(u - i, 0, 1);
    const tv = clamp(v - j, 0, 1);
    const ids = [j * panel.nu + i, j * panel.nu + i + 1, (j + 1) * panel.nu + i, (j + 1) * panel.nu + i + 1].map(
      (k) => panel.grid[k]!,
    );
    const w = [(1 - tu) * (1 - tv), tu * (1 - tv), (1 - tu) * tv, tu * tv];
    const p: [number, number, number] = [0, 0, 0];
    const n: [number, number, number] = [0, 0, 0];
    let light = 0;
    let free = 0;
    ids.forEach((id, k) => {
      for (let a = 0; a < 3; a++) {
        p[a]! += this.x[id * 3 + a]! * w[k]!;
        n[a]! += this.normals[id * 3 + a]! * w[k]!;
      }
      light += this.light[id]! * w[k]!;
      free += this.free[id]! * w[k]!;
    });
    return { p, n: unit(n), t: unit(sub(this.point(ids[1]!), this.point(ids[0]!))), light, free };
  }
}

/** The cloth itself, split by material. */
export function clothParts(s: Surface): Parts {
  const geos = new Map<string, { geo: Geo; ids: Map<number, number> }>();
  for (const p of s.model.panels)
    for (let j = 0; j + 1 < p.nv; j++)
      for (let i = 0; i + 1 < p.nu; i++) {
        // Panels keep their own vertices, so their weave can meet at an angle.
        const name = p.material(j, i);
        const key = `${name}|${p.id}`;
        let entry = geos.get(key);
        if (!entry) geos.set(key, (entry = { geo: new Geo(), ids: new Map() }));
        const { geo, ids } = entry;
        const get = (ii: number, jj: number) => {
          const k = jj * p.nu + ii;
          const known = ids.get(k);
          if (known !== undefined) return known;
          const v = p.grid[k]!;
          const id = geo.vertex(s.point(v), s.normal(v), [p.flat[k * 2]!, p.flat[k * 2 + 1]!], s.light[v]!, s.free[v]!);
          ids.set(k, id);
          return id;
        };
        const [a, b, c, d] = [get(i, j), get(i + 1, j), get(i + 1, j + 1), get(i, j + 1)];
        if (p.facing > 0) geo.quad(a, b, c, d);
        else geo.quad(a, d, c, b);
      }
  const grouped = new Map<string, Mesh[]>();
  for (const [key, { geo }] of geos) {
    const name = key.split('|')[0]!;
    grouped.set(name, [...(grouped.get(name) ?? []), geo.mesh()]);
  }
  return new Map([...grouped].map(([name, meshes]) => [name, merge(meshes)]));
}

/** A blend shape: the way from one skin to another, times a gain. */
export interface ShapeTarget {
  name: string;
  from: Parts;
  to: Parts;
  gain: number;
}

/** Attaches morph targets computed as differences between two skins. */
export function withTargets(base: Parts, targets: readonly ShapeTarget[]): Parts {
  const out: Parts = new Map();
  for (const [name, mesh] of base)
    out.set(name, {
      ...mesh,
      targets: targets.map((t) => {
        const [from, to] = [t.from.get(name), t.to.get(name)];
        if (!from || !to || from.position.length !== mesh.position.length || to.position.length !== mesh.position.length)
          throw new Error(`Morph target ${t.name} changed topology of ${name}`);
        const scale = (d: Float32Array) => (t.gain === 1 ? d : d.map((v) => v * t.gain));
        return {
          name: t.name,
          position: scale(subtract(to.position, from.position)),
          normal: scale(subtract(to.normal, from.normal)),
        };
      }),
    });
  return out;
}
