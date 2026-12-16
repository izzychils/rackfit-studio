import { PRESETS, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { clamp, lerp, smoothstep } from '../core/sdf.ts';
import { anatomy, jointOf } from './anatomy.ts';
import { sealCavities, smoothHead } from './head.ts';
import { armWeights, strikePose } from './pose.ts';
import { neighbours, polish } from './polish.ts';
import { subdivision, triangulate, type Subdivision } from './subdivide.ts';

type V3 = [number, number, number];

/** What each preset is built from, before it meets a tape measure. */
const RECIPES: Record<PresetId, { sex: 'male' | 'female'; muscle: number; shapes: Record<string, number> }> = {
  man: {
    sex: 'male',
    muscle: 0.5,
    shapes: {
      'torso/torso-muscle-pectoral-incr': 0.5,
      'torso/torso-muscle-dorsi-incr': 0.25,
      'torso/torso-vshape-incr': 0.2,
      'stomach/stomach-tone-incr': 0.6,
      'armslegs/l-upperarm-shoulder-muscle-incr': 0.2,
      'armslegs/r-upperarm-shoulder-muscle-incr': 0.2,
    },
  },
  woman: {
    sex: 'female',
    muscle: 0.12,
    shapes: {
      'breast/female-young-averagemuscle-averageweight-averagecup-maxfirmness': 0.55,
      'breast/female-young-averagemuscle-averageweight-maxcup-maxfirmness': 0.3,
      'stomach/stomach-tone-incr': 0.4,
      'buttocks/buttocks-volume-incr': 0.25,
    },
  },
};

export interface Template {
  /** Slim body in its display pose, in metres, feet on the floor. */
  slim: Float64Array;
  /** What has to be added to reach the fullest body, spread by region later. */
  fuller: Float64Array;
  arm: Float32Array;
  coarse: Uint32Array;
  fine: Subdivision & { index: Uint32Array; arm: Float32Array };
  joints: Record<'shoulder' | 'elbow' | 'wrist' | 'knuckle' | 'chest' | 'hip' | 'knee' | 'ankle' | 'neck' | 'head', V3>;
  headTop: number;
}

const cache = new Map<PresetId, Template>();

/** `weight` runs from 0 (slim) to 1 (heavy). */
function shape(presetId: PresetId, weight: number): Float64Array {
  const data = anatomy();
  const { sex, muscle, shapes } = RECIPES[presetId];
  const p = Float64Array.from(data.position);
  for (const e of ['caucasian', 'african', 'asian']) data.addShape(p, `macrodetails/${e}-${sex}-young`, 1 / 3);
  const low = clamp(1 - weight * 2, 0, 1);
  const high = clamp(weight * 2 - 1, 0, 1);
  for (const [m, share] of [
    ['averagemuscle', 1 - muscle],
    ['maxmuscle', muscle],
  ] as const) {
    const add = (w: string, amount: number) =>
      amount > 0 && data.addShape(p, `macrodetails/universal-${sex}-young-${m}-${w}`, amount * share);
    add('minweight', low);
    add('averageweight', 1 - low - high);
    add('maxweight', high);
    data.addShape(p, `macrodetails/proportions/${sex}-young-${m}-averageweight-idealproportions`, 0.6 * share);
  }
  for (const [name, amount] of Object.entries(shapes)) data.addShape(p, name, amount);
  return p.map((v) => v / 10);
}

const joint = (p: Float64Array, name: string, end: 'head' | 'tail' = 'head'): V3 => {
  const b = anatomy().bones.find((x) => x.name === name)!;
  return jointOf(p, b[end]);
};

export function template(presetId: PresetId): Template {
  const known = cache.get(presetId);
  if (known) return known;
  const { bodyVertices, face } = anatomy();
  const coarse = triangulate(face);
  const arm = armWeights();
  const inseam = PRESETS[presetId].fixed.inseam / 100;
  const height = PRESETS[presetId].heightCm / 100;

  const build = (weight: number, scaleFrom?: number): { p: Float64Array; scale: number } => {
    const p = shape(presetId, weight);
    strikePose(p);
    let [low, high] = [Infinity, -Infinity];
    for (let v = 0; v < bodyVertices; v++) {
      low = Math.min(low, p[v * 3 + 1]!);
      high = Math.max(high, p[v * 3 + 1]!);
    }
    const scale = scaleFrom ?? height / (high - low);
    for (let i = 0; i < p.length; i += 3) {
      p[i]! *= scale;
      p[i + 1] = (p[i + 1]! - low) * scale;
      p[i + 2]! *= scale;
    }
    return { p, scale };
  };
  const slim = build(0.22);
  const full = build(0.92, slim.scale);

  // Leg length is set by the inseam. Everything above the waist keeps its height.
  const level = (p: Float64Array) => {
    let crotch = Infinity;
    for (let v = 0; v < bodyVertices; v++)
      if (Math.abs(p[v * 3]!) < 0.004 && p[v * 3 + 1]! > 0.5) crotch = Math.min(crotch, p[v * 3 + 1]!);
    const top = crotch + 0.24;
    const ankle = 0.1;
    for (let i = 0; i < p.length; i += 3) {
      const y = p[i + 1]!;
      if (arm[(i / 3) | 0]! > 0.5 || y >= top || y <= ankle) continue;
      p[i + 1] =
        y <= crotch
          ? lerp(ankle, inseam, (y - ankle) / (crotch - ankle))
          : y + (inseam - crotch) * (1 - smoothstep(crotch, top, y));
    }
  };
  level(slim.p);
  level(full.p);

  const headTop = height;
  const chin = joint(slim.p, 'jaw', 'tail');
  const neck = joint(slim.p, 'neck01');
  const centreOf = (p: Float64Array): V3 => {
    const h = joint(p, 'head');
    return [0, headTop - 0.112, h[2] + 0.02];
  };
  const near = neighbours(face, bodyVertices);
  for (const { p } of [slim, full]) {
    const frame = { centre: centreOf(p), chin: chin[1] - 0.016, nape: neck[1] + 0.075 };
    sealCavities(p, coarse, near, frame);
    smoothHead(p.subarray(0, bodyVertices * 3), coarse, frame);
    const chest = (['L', 'R'] as const).map((s) => joint(p, `breast.${s}`, 'tail'));
    polish(p, near, chest);
  }

  const fine = subdivision(face, bodyVertices);
  const result: Template = {
    slim: slim.p,
    fuller: full.p.map((v, i) => v - slim.p[i]!),
    arm,
    coarse,
    fine: { ...fine, index: triangulate(fine.face), arm: fine.spread(arm) },
    joints: {
      shoulder: joint(slim.p, 'upperarm01.L'),
      elbow: joint(slim.p, 'lowerarm01.L'),
      wrist: joint(slim.p, 'wrist.L'),
      knuckle: joint(slim.p, 'finger3-1.L'),
      chest: joint(slim.p, 'breast.L', 'tail'),
      hip: joint(slim.p, 'upperleg01.L'),
      knee: joint(slim.p, 'lowerleg01.L'),
      ankle: joint(slim.p, 'foot.L'),
      neck,
      head: joint(slim.p, 'head'),
    },
    headTop,
  };
  cache.set(presetId, result);
  return result;
}
