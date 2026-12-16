import { PRESETS, type MorphRecord, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { clamp, lerp, smoothstep, type Bounds, type SdfGrid, type Vec3 } from '../core/sdf.ts';
import { meshField } from '../core/mesh-field.ts';
import { vertexNormals } from '../core/mesh.ts';
import { girth, section, tape } from './measure.ts';
import { ARM_ANGLE } from './pose.ts';
import { template, type Template } from './template.ts';

/**
 * A mannequin reshaped until a tape measure agrees with the labels, so "98 cm
 * chest" in the interface is 98 cm on the mesh. tests/unit/body-mesh checks it.
 */

export const BODY_BOUNDS: Bounds = { min: [-0.62, -0.02, -0.3], max: [0.62, 1.82, 0.34] };

interface Landmarks {
  crotch: number;
  hip: number;
  waist: number;
  chest: number;
  shoulder: number;
  /** Where the side of the neck meets the shoulder, less 2 cm. */
  neck: number;
}

export interface Body {
  presetId: PresetId;
  dims: MorphRecord;
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  /** 1 on the arms, 0 on the torso, per vertex. */
  arm: Float32Array;
  skeleton: { y: Landmarks; scale: number; headTop: number };
  /** Left arm centre line from shoulder to fingertips (x > 0), and its radii. */
  armLine: { points: Vec3[]; radii: number[]; wrist: number };
  legLine: { points: Vec3[]; radii: number[] };
  headCentre: Vec3;
  /** Moves a point of the narrowest body out to this body's shoulder width. */
  warp: (x: number, y: number) => number;
  field: (cell: number, bounds?: Bounds) => SdfGrid;
}

/** Slimmest authored body: the rest shape every blend shape grows from. */
export function restDims(presetId: PresetId): MorphRecord {
  const { range } = PRESETS[presetId];
  return { chest: range.chest[0], waist: range.waist[0], hip: range.hip[0], shoulder: range.shoulder[0] };
}

/** Shoulder point to shoulder point, seen from the joint underneath. */
const SHOULDER_PAD = 0.0225;

const landmarkCache = new Map<PresetId, Landmarks>();

function landmarks(presetId: PresetId, t: Template): Landmarks {
  const known = landmarkCache.get(presetId);
  if (known) return known;
  const crotch = PRESETS[presetId].fixed.inseam / 100;
  const chest = t.joints.chest[1];
  const trunk = (v: number) => t.arm[v]! < 0.5;
  const scan = (from: number, to: number, better: (a: number, b: number) => boolean) => {
    let [at, best] = [from, girth(t.slim, t.coarse, from, trunk)];
    for (let y = from; y <= to; y += 0.005) {
      const g = girth(t.slim, t.coarse, y, trunk);
      if (better(g, best)) [at, best] = [y, g];
    }
    return at;
  };
  let side = 0;
  for (let v = 0; v < t.arm.length; v++) {
    const [x, y] = [Math.abs(t.slim[v * 3]!), t.slim[v * 3 + 1]!];
    if (x > 0.066 && x < 0.082 && y < t.headTop - 0.235) side = Math.max(side, y);
  }
  const marks: Landmarks = {
    crotch,
    // Fullest part of the seat, where a tailor measures it.
    hip: crotch + 0.095 * (t.headTop / 1.78),
    waist: scan(crotch + 0.16, chest - 0.1, (a, b) => a < b),
    chest,
    shoulder: t.joints.shoulder[1] + 0.028,
    neck: side - 0.02,
  };
  landmarkCache.set(presetId, marks);
  return marks;
}

/** Smooth curve through (height, value) pairs, flat beyond both ends. */
function through(keys: readonly (readonly [number, number])[]): (y: number) => number {
  return (y) => {
    if (y <= keys[0]![0]) return keys[0]![1];
    for (let i = 0; i + 1 < keys.length; i++) {
      const [a, va] = keys[i]!;
      const [b, vb] = keys[i + 1]!;
      if (y <= b) return lerp(va, vb, smoothstep(a, b, y));
    }
    return keys[keys.length - 1]![1];
  };
}

export function makeBody(presetId: PresetId, dims: MorphRecord): Body {
  const t = template(presetId);
  const y = landmarks(presetId, t);
  const { range } = PRESETS[presetId];
  const scale = t.headTop / 1.78;
  const full = (m: 'chest' | 'waist' | 'hip') => clamp((dims[m] - range[m][0]) / (range[m][1] - range[m][0]), 0, 1);

  // Each region gains weight on its own, then joins its neighbours smoothly.
  const [fc, fw, fh] = [full('chest'), full('waist'), full('hip')];
  const vertices = t.arm.length;
  const start = t.slim.slice(0, vertices * 3);
  for (let v = 0; v < vertices; v++) {
    const h = t.slim[v * 3 + 1]!;
    const above = smoothstep(y.hip + 0.01, y.waist - 0.01, h);
    const upper = smoothstep(y.waist + 0.01, y.chest - 0.01, h);
    const trunk = fh * (1 - above) + fw * (above - upper) + fc * upper;
    const amount = lerp(trunk, fc * 0.8, t.arm[v]!);
    for (let k = 0; k < 3; k++) start[v * 3 + k]! += t.fuller[v * 3 + k]! * amount;
  }

  // Centre line of the trunk and of each leg, so girth grows about the middle.
  const spine = through(
    [y.crotch, y.hip, y.waist, y.chest, y.shoulder].map((h) => {
      const ring = section(start, t.coarse, h, (v) => t.arm[v]! < 0.5).map((p) => p[1]);
      return [h, (Math.min(...ring) + Math.max(...ring)) / 2] as const;
    }),
  );
  const legX = through([
    [0.1, t.joints.ankle[0]],
    [t.joints.knee[1], t.joints.knee[0]],
    [y.crotch, lerp(t.joints.hip[0], t.joints.knee[0], 0.25)],
  ]);

  const factor = { chest: 1, rib: 1, waist: 1, flank: 1, hip: 1, seat: 1 };
  const ring = { ...y, rib: (y.waist + y.chest) / 2, flank: (y.hip + y.waist) / 2, seat: y.crotch + 0.028 * scale };
  const widen = dims.shoulder / 200 - SHOULDER_PAD - t.joints.shoulder[0];
  const floor = range.shoulder[0] / 200 - SHOULDER_PAD - t.joints.shoulder[0];
  const reach = (h: number) => t.joints.shoulder[0] + Math.tan(ARM_ANGLE) * Math.max(0, t.joints.shoulder[1] - h);
  /** How much of a shoulder change reaches a point: all of it on the arms. */
  const share = (x: number, h: number) => {
    const upper = smoothstep(0.045, t.joints.shoulder[0] * 0.94, Math.abs(x)) * smoothstep(y.chest + 0.02, y.shoulder - 0.03, h);
    const line = reach(h) - 0.066;
    const side = smoothstep(line - 0.03, line + 0.035, Math.abs(x));
    return Math.max(upper, side * smoothstep(y.crotch - 0.35, y.crotch - 0.1, h));
  };

  const shaped = (): Float64Array => {
    const p = start.slice();
    const grow = through([
      [t.joints.knee[1] - 0.12, 1],
      [y.crotch - 0.1, lerp(1, factor.seat, 0.82)],
      [ring.seat, factor.seat],
      [y.hip, factor.hip],
      [ring.flank, factor.flank],
      [y.waist, factor.waist],
      [ring.rib, factor.rib],
      [y.chest, factor.chest],
      [y.shoulder - 0.005, 1],
    ]);
    // A wider chest moves the arms aside instead of growing into them.
    const push = Math.max(0, factor.chest - 1) * 0.16 + fc * 0.018;
    for (let v = 0; v < vertices; v++) {
      const [x, h, z] = [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!];
      const s = lerp(grow(h), 1, t.arm[v]!);
      const c = spine(h);
      const leg = 1 - smoothstep(y.crotch - 0.16, y.crotch + 0.1, h);
      const cx = Math.sign(x) * legX(h) * leg;
      const aside = t.arm[v]! * push * smoothstep(0, 0.16, t.joints.shoulder[1] - h);
      const wide = cx + (x - cx) * s + Math.sign(x) * aside;
      p[v * 3] = wide + Math.sign(x) * widen * share(x, h);
      p[v * 3 + 2] = c + (z - c) * s;
    }
    return p;
  };

  let fine = t.fine.apply(shaped());
  const trunk = (v: number) => t.fine.arm[v]! < 0.5;
  // Between the measured rings a slim body keeps its curves. A full one is
  // rounder, so the rings in between may not fall far below their neighbours.
  const target = (m: keyof typeof factor, now: number) => {
    if (m === 'flank') return Math.max(now, ((dims.hip + dims.waist) / 200) * lerp(0.94, 1, Math.max(fw, fh)));
    if (m === 'rib') return Math.max(now, ((dims.waist + dims.chest) / 200) * lerp(0.92, 1, Math.max(fw, fc)));
    // Nothing below the seat may be wider than the seat itself.
    if (m === 'seat') return Math.min(now, (dims.hip / 100) * 0.995);
    return dims[m] / 100;
  };
  for (let i = 0; i < 8; i++) {
    let worst = 0;
    if (i === 1) {
      factor.flank = (factor.hip + factor.waist) / 2;
      factor.rib = (factor.waist + factor.chest) / 2;
      factor.seat = factor.hip;
      fine = t.fine.apply(shaped());
    }
    for (const m of ['chest', 'waist', 'hip', 'flank', 'rib', 'seat'] as const) {
      const now = tape(section(fine, t.fine.index, ring[m], trunk));
      const ratio = target(m, now) / now;
      factor[m] *= ratio;
      worst = Math.max(worst, Math.abs(ratio - 1));
    }
    fine = t.fine.apply(shaped());
    if (worst < 0.0015) break;
  }

  const position = Float32Array.from(fine);
  const { index } = t.fine;
  const shift = (p: Vec3): Vec3 => [p[0] + widen, p[1], p[2]];
  const { shoulder, elbow, wrist, knuckle, knee, ankle, hip } = t.joints;
  const tip: Vec3 = [knuckle[0] + (knuckle[0] - wrist[0]) * 0.9, knuckle[1] - 0.09 * scale, knuckle[2] + 0.02];
  const fields = new Map<string, SdfGrid>();
  return {
    presetId,
    dims,
    position,
    index,
    normal: vertexNormals(position, index),
    arm: t.fine.arm,
    skeleton: { y, scale, headTop: t.headTop },
    armLine: {
      points: [shoulder, elbow, wrist, tip].map((p) => shift(p)),
      radii: [0.055, 0.044, 0.028, 0.03].map((r) => r * scale * lerp(1, 1.2, fc)),
      wrist: Math.hypot(...elbow.map((v, k) => v - shoulder[k]!)) + Math.hypot(...wrist.map((v, k) => v - elbow[k]!)),
    },
    legLine: {
      points: [[hip[0], y.crotch + 0.05, hip[2]], [legX(y.crotch), y.crotch - 0.03, hip[2]], knee, ankle],
      radii: [0.09, 0.09, 0.056, 0.038].map((r) => r * scale * lerp(1, 1.3, fh)),
    },
    headCentre: [0, t.headTop - 0.1 * scale, t.joints.head[2] + 0.02],
    warp: (x, h) => x + Math.sign(x) * (widen - floor) * share(x, h),
    field: (cell, bounds = BODY_BOUNDS) => {
      const key = `${cell}:${JSON.stringify(bounds)}`;
      let grid = fields.get(key);
      if (!grid) fields.set(key, (grid = meshField(position, index, bounds, cell, 2)));
      return grid;
    },
  };
}
