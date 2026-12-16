import { PRESETS, type MorphRecord, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { chain, clamp, ellipsoid, lerp, limb, smin, smoothstep, type Bounds, type Sdf, type Vec3 } from './sdf.ts';

/**
 * A mannequin defined by tape measurements. The torso is a stack of rounded
 * cross-sections whose perimeters are solved from the requested circumferences,
 * so "98 cm chest" in the interface is 98 cm on the mesh. tests/assets checks it.
 */

interface Skeleton {
  scale: number;
  y: { crotch: number; hip: number; waist: number; rib: number; chest: number; upper: number; shoulder: number; neck: number };
  headTop: number;
}

export interface Body {
  presetId: PresetId;
  dims: MorphRecord;
  sdf: Sdf;
  torso: Sdf;
  skeleton: Skeleton;
  /** Right arm centre line from shoulder to wrist (x > 0), and its radii. */
  arm: { points: Vec3[]; radii: number[] };
  leg: { points: Vec3[]; radii: number[] };
  /** Moves a point of the base-shoulder body to this body's shoulder width. */
  warp: (x: number, y: number) => number;
}

export const BODY_BOUNDS: Bounds = { min: [-0.78, -0.02, -0.26], max: [0.78, 1.84, 0.3] };

const SKELETONS: Record<PresetId, Skeleton> = {
  man: {
    scale: 1,
    y: { crotch: 0.8, hip: 0.9, waist: 1.09, rib: 1.19, chest: 1.3, upper: 1.385, shoulder: 1.445, neck: 1.5 },
    headTop: 1.78,
  },
  woman: {
    scale: 0.944,
    y: { crotch: 0.765, hip: 0.855, waist: 1.045, rib: 1.125, chest: 1.215, upper: 1.305, shoulder: 1.365, neck: 1.42 },
    headTop: 1.68,
  },
};

interface Row {
  y: number;
  a: number;
  b: number;
  zc: number;
}

const EXPONENT = 2.35;
const LEG_BLEND = 0.026;
/** Shoulder joint to wrist at full scale, in metres. */
const WRIST = 0.588;

/** Perimeter of a superellipse with semi-axes 1 and `ratio`. */
function unitPerimeter(ratio: number): number {
  let length = 0;
  let px = 1;
  let pz = 0;
  const steps = 720;
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = Math.sign(c) * Math.abs(c) ** (2 / EXPONENT);
    const z = Math.sign(s) * Math.abs(s) ** (2 / EXPONENT) * ratio;
    length += Math.hypot(x - px, z - pz);
    px = x;
    pz = z;
  }
  return length;
}

function row(y: number, circumference: number, ratio: number, zc: number): Row {
  const a = circumference / unitPerimeter(ratio);
  return { y, a, b: a * ratio, zc };
}

/** Monotone cubic through the rows, so sections never overshoot between keys. */
function makeProfile(rows: Row[]) {
  const key = (get: (r: Row) => number) => {
    const n = rows.length;
    const d: number[] = [];
    const m: number[] = [];
    for (let i = 0; i < n - 1; i++) d.push((get(rows[i + 1]!) - get(rows[i]!)) / (rows[i + 1]!.y - rows[i]!.y));
    m.push(d[0]!);
    for (let i = 1; i < n - 1; i++) m.push(d[i - 1]! * d[i]! <= 0 ? 0 : (2 * d[i - 1]! * d[i]!) / (d[i - 1]! + d[i]!));
    m.push(d[n - 2]!);
    return (y: number) => {
      if (y <= rows[0]!.y) return get(rows[0]!);
      if (y >= rows[n - 1]!.y) return get(rows[n - 1]!);
      let i = 0;
      while (rows[i + 1]!.y < y) i++;
      const h = rows[i + 1]!.y - rows[i]!.y;
      const t = (y - rows[i]!.y) / h;
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        get(rows[i]!) * (2 * t3 - 3 * t2 + 1) +
        m[i]! * h * (t3 - 2 * t2 + t) +
        get(rows[i + 1]!) * (-2 * t3 + 3 * t2) +
        m[i + 1]! * h * (t3 - t2)
      );
    };
  };
  return { a: key((r) => r.a), b: key((r) => r.b), zc: key((r) => r.zc) };
}

function loft(rows: Row[]): Sdf {
  const p = makeProfile(rows);
  const y0 = rows[0]!.y;
  const y1 = rows[rows.length - 1]!.y;
  const n = EXPONENT;
  return (x, y, z) => {
    const yc = clamp(y, y0, y1);
    const a = p.a(yc);
    const b = p.b(yc);
    const dz = z - p.zc(yc);
    const ux = Math.abs(x) / a;
    const uz = Math.abs(dz) / b;
    const s = ux ** n + uz ** n;
    const r = s ** (1 / n);
    let d: number;
    if (r < 1e-6) d = -Math.min(a, b);
    else {
      const k = r ** (1 - n);
      const gx = (k * ux ** (n - 1)) / a;
      const gz = (k * uz ** (n - 1)) / b;
      d = (r - 1) / Math.max(Math.hypot(gx, gz), 1e-6);
    }
    const dy = Math.abs(y - yc);
    return dy === 0 ? d : d > 0 ? Math.hypot(d, dy) : Math.max(d, dy);
  };
}

/** Horizontal perimeter of a field at height y, by ray casting from the axis. */
export function perimeterAt(sdf: Sdf, y: number, zc = 0, steps = 360): number {
  let length = 0;
  let first: [number, number] | undefined;
  let prev: [number, number] | undefined;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const cx = Math.cos(t);
    const cz = Math.sin(t);
    let lo = 0;
    let hi = 0.5;
    for (let k = 0; k < 26; k++) {
      const mid = (lo + hi) / 2;
      if (sdf(cx * mid, y, zc + cz * mid) < 0) lo = mid;
      else hi = mid;
    }
    const p: [number, number] = [cx * lo, cz * lo];
    if (prev) length += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    else first = p;
    prev = p;
  }
  return length + Math.hypot(first![0] - prev![0], first![1] - prev![1]);
}

function solveScale(target: number, measure: (scale: number) => number): number {
  let lo = 0.6;
  let hi = 1.2;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (measure(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function makeBody(presetId: PresetId, dims: MorphRecord): Body {
  const sk = SKELETONS[presetId];
  const s = sk.scale;
  const female = presetId === 'woman';
  const C = dims.chest / 100;
  const W = dims.waist / 100;
  const H = dims.hip / 100;
  const preset = PRESETS[presetId];

  // Fuller bodies are deeper front to back, not just wider.
  const fullness = (m: 'chest' | 'waist' | 'hip') => (dims[m] - preset.range[m][0]) / (preset.range[m][1] - preset.range[m][0]);
  const fc = fullness('chest');
  const fw = fullness('waist');
  const fh = fullness('hip');
  const belly = 0.028 * fw;

  const torsoRows = (chestScale: number, hipScale = 1): Row[] => [
    row(sk.y.crotch + 0.014 * s, H * 0.56, 0.95, -0.008),
    row(sk.y.crotch + 0.056 * s, H * 0.92, 0.75, -0.012),
    row(sk.y.hip, H * hipScale, lerp(0.7, 0.78, fh), -0.014),
    row(lerp(sk.y.hip, sk.y.waist, 0.52), lerp(H, W, female ? 0.42 : 0.5) * 1.0, lerp(0.71, 0.84, fw), -0.006 + belly * 0.7),
    row(sk.y.waist, W, lerp(0.74, 0.9, fw), 0.002 + belly),
    row(sk.y.rib, lerp(W, C, female ? 0.42 : 0.52), lerp(0.72, 0.84, (fw + fc) / 2), 0.004 + belly * 0.5),
    row(sk.y.chest, C * chestScale, lerp(female ? 0.64 : 0.68, 0.78, fc), 0.002),
    row(sk.y.upper, C * chestScale * 0.93, lerp(0.58, 0.68, fc), -0.006),
    row(sk.y.shoulder, lerp(0.76, C * 0.74, 0.5), 0.5, -0.016),
    row(sk.y.neck, 0.44 * s, 0.78, -0.02),
  ];

  const bustRadius = female ? lerp(0.052, 0.078, fc) : lerp(0.05, 0.062, fc);
  const bust = (x: number, y: number, z: number, rows: Row[]) => {
    const p = rows[6]!;
    const r = bustRadius;
    const cx = p.a * (female ? 0.46 : 0.47);
    const cy = sk.y.chest + (female ? -0.002 : 0.012);
    const cz = p.zc + p.b * (female ? 0.74 : 0.7);
    return ellipsoid([cx, cy, cz], [r * (female ? 1.02 : 1.35), r * (female ? 1.05 : 0.95), r * (female ? 0.95 : 0.62)])(
      Math.abs(x),
      y,
      z,
    );
  };

  const makeTorso = (chestScale: number, hipScale = 1): Sdf => {
    const rows = torsoRows(chestScale, hipScale);
    const base = loft(rows);
    return (x, y, z) => smin(base(x, y, z), bust(x, y, z, rows), female ? 0.045 : 0.06);
  };
  const chestScale = solveScale(C, (k) => perimeterAt(makeTorso(k), sk.y.chest, 0, 180));

  const thigh = lerp(0.077, 0.103, fh) * (female ? 1.02 : 1.0);
  const hipRow = torsoRows(1)[2]!;
  // Thighs keep a hair's gap, so trousers have somewhere to go.
  const hipX = Math.max(hipRow.a * 0.99 - thigh, thigh + 0.006);
  const legPoints: Vec3[] = [
    [hipX, sk.y.crotch + 0.05, -0.01],
    [hipX + 0.002, sk.y.crotch - 0.03, -0.006],
    [lerp(hipX, 0.094, 0.5), lerp(sk.y.crotch, 0.47 * s, 0.5), 0.002],
    [0.096, 0.475 * s, 0.004],
    [0.099, 0.35 * s, -0.014],
    [0.101, 0.2 * s, -0.02],
    [0.102, 0.09 * s, -0.022],
  ];
  const knee = lerp(0.051, 0.064, fh) * s;
  const legRadii = [thigh * 0.97, thigh, thigh * 0.84, knee, knee * 1.02, knee * 0.8, 0.036 * s];
  const leg = limb(legPoints.map((p, i) => [p, legRadii[i]!] as const));
  // The legs add a little at hip height, so the seat is solved with them attached.
  const hipScale = solveScale(H, (k) => {
    const t = makeTorso(chestScale, k);
    return perimeterAt((x, y, z) => smin(t(x, y, z), leg(Math.abs(x), y, z), LEG_BLEND), sk.y.hip, -0.014, 180);
  });
  const torso = makeTorso(chestScale, hipScale);

  // Arms hang a little away from the body, like a shop mannequin, built at the preset's minimum shoulder width.
  const baseShoulder = preset.range.shoulder[0] / 100;
  const sx = baseShoulder / 2 - 0.042 * s;
  const sy = sk.y.shoulder - 0.018 * s;
  const angle = (22 * Math.PI) / 180;
  const along = (d: number, forward: number): Vec3 => [
    sx + Math.sin(angle) * d * s,
    sy - Math.cos(angle) * d * s,
    -0.016 + forward,
  ];
  const armFull = lerp(0.94, 1.22, fc) * (female ? 0.86 : 1) * s;
  const armPoints: Vec3[] = [along(0, 0), along(0.14, 0), along(0.315, 0.002), along(0.39, 0.008), along(WRIST, 0.028)];
  const armRadii = [0.054, 0.0475, 0.037, 0.039, 0.0255].map((r, i) => r * (i === 4 ? lerp(1, armFull, 0.4) : armFull));
  const arm = limb(armPoints.map((p, i) => [p, armRadii[i]!] as const));

  // Palm faces the thigh, so finger spread runs front to back.
  const hand = (d: number, side: number, forward: number): Vec3 => along(WRIST + d, 0.028 + forward + side);
  const hs = s * (female ? 0.92 : 1);
  const palm = chain(
    [
      [hand(0.035, 0.014, 0.002), 0.0165 * hs],
      [hand(0.095, 0.022, 0.006), 0.0135 * hs],
    ],
    0.01,
  );
  const palm2 = chain(
    [
      [hand(0.03, -0.012, 0.002), 0.016 * hs],
      [hand(0.092, -0.022, 0.006), 0.0125 * hs],
    ],
    0.01,
  );
  const fingers = [0.029, 0.0098, -0.0095, -0.0275].map((side, i) =>
    chain(
      [
        [hand(0.092, side, 0.006), 0.0095 * hs],
        [hand(0.135 + [0, 0.006, 0.004, -0.008][i]!, side * 1.04, 0.011), 0.0084 * hs],
        [hand(0.17 + [-0.004, 0.006, 0, -0.016][i]!, side * 1.02, 0.022), 0.0068 * hs],
      ],
      0.006,
    ),
  );
  const thumb = chain(
    [
      [hand(0.028, 0.02, 0.006), 0.0135 * hs],
      [hand(0.07, 0.046, 0.012), 0.0105 * hs],
      [hand(0.105, 0.054, 0.016), 0.0085 * hs],
    ],
    0.008,
  );

  const fx = 0.104;
  const foot = chain(
    [
      [[fx, 0.034 * s, -0.052 * s], 0.032 * s],
      [[fx + 0.004, 0.04 * s, 0.03 * s], 0.031 * s],
      [[fx + 0.01, 0.026 * s, 0.112 * s], 0.026 * s],
      [[fx + 0.008, 0.018 * s, 0.168 * s], 0.0175 * s],
    ],
    0.03,
  );
  const ball = chain(
    [
      [[fx - 0.018, 0.022 * s, 0.1 * s], 0.0215 * s],
      [[fx - 0.016, 0.0185 * s, 0.168 * s], 0.0175 * s],
    ],
    0.01,
  );

  const ht = sk.headTop;
  const skull = ellipsoid([0, ht - 0.1 * s, -0.006], [0.076 * s, 0.1 * s, 0.096 * s]);
  const jaw = ellipsoid([0, ht - 0.168 * s, 0.022 * s], [0.054 * s, 0.062 * s, 0.066 * s]);
  const neckR = (female ? 0.051 : 0.06) * s;
  const neck = chain(
    [
      [[0, sk.y.neck - 0.04 * s, -0.026], neckR * 1.14],
      [[0, sk.y.neck + 0.03 * s, -0.018], neckR],
      [[0, ht - 0.17 * s, -0.004], neckR * 0.95],
    ],
    0.02,
  );
  const trap = chain(
    [
      [[0.03 * s, sk.y.neck + 0.005, -0.026], 0.04 * s],
      [[sx * 0.98, sy + 0.012 * s, -0.018], 0.04 * s * lerp(1, armFull, 0.5)],
    ],
    0.02,
  );

  const widen = dims.shoulder / 100 / 2 - baseShoulder / 2;
  const inner = 0.045;
  const outer = sx * 0.9;
  const band = (y: number) => smoothstep(sk.y.waist - 0.02, sk.y.chest - 0.02, y);
  /** Only the arm side moves: torso below the chest keeps its measured shape. */
  const armSide = (x: number, y: number) => {
    const line = sx + Math.tan(angle) * Math.max(0, sy - y) - 0.075;
    return smoothstep(line - 0.02, line + 0.03, Math.abs(x));
  };
  const weight = (x: number, y: number) => {
    const upper = smoothstep(inner, outer, Math.abs(x)) * smoothstep(sk.y.chest + 0.01, sk.y.shoulder - 0.02, y);
    return Math.max(upper, armSide(x, y) * (y > sk.y.shoulder ? 1 : Math.max(band(y), armSide(x, y))));
  };
  const warp = (x: number, y: number) => x + Math.sign(x) * widen * weight(x, y);
  const unwarp = (x: number, y: number) => {
    if (widen === 0) return x;
    let u = x;
    for (let i = 0; i < 6; i++) u = x - Math.sign(x) * widen * weight(u, y);
    return u;
  };

  const sdf: Sdf = (x0, y, z) => {
    const x = unwarp(x0, y);
    const ax = Math.abs(x);
    let d = torso(x, y, z);
    if (y > sk.y.chest - 0.05) d = smin(d, trap(ax, y, z), 0.05);
    d = smin(d, arm(ax, y, z), 0.035);
    if (y < sk.y.hip + 0.1) {
      d = smin(d, leg(ax, y, z), LEG_BLEND);
      if (y < 0.25) d = smin(d, smin(foot(ax, y, z), ball(ax, y, z), 0.025), 0.03);
    }
    if (y > sk.y.shoulder - 0.06) {
      d = smin(d, neck(x, y, z), 0.035);
      d = smin(d, smin(skull(x, y, z), jaw(x, y, z), 0.06), 0.02);
    }
    if (ax > 0.3 && y < sy - 0.4 * s) {
      let h = smin(palm(ax, y, z), palm2(ax, y, z), 0.02);
      for (const f of fingers) h = smin(h, f(ax, y, z), 0.006);
      h = smin(h, thumb(ax, y, z), 0.014);
      d = smin(d, h, 0.018);
    }
    return d;
  };

  const shift = (p: Vec3): Vec3 => [p[0] + widen, p[1], p[2]];
  return {
    presetId,
    dims,
    sdf,
    torso,
    skeleton: sk,
    arm: { points: [...armPoints.map(shift), shift(hand(0.17, 0, 0.02))], radii: [...armRadii, 0.03] },
    leg: { points: legPoints, radii: legRadii },
    warp,
  };
}

/** Slimmest authored body: the rest shape every blend shape grows from. */
export function restDims(presetId: PresetId): MorphRecord {
  const { range } = PRESETS[presetId];
  return { chest: range.chest[0], waist: range.waist[0], hip: range.hip[0], shoulder: range.shoulder[0] };
}
