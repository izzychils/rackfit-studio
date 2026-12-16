import { vertexNormals, type Mesh } from './mesh.ts';
import { clamp, lerp, smoothstep, type Vec3 } from './sdf.ts';
import { addPart, tube, type Parts } from './skin.ts';

export interface ShoeStyle {
  /** Height of the collar at the heel, in metres. */
  collar: number;
  laces: boolean;
  /** Midsole thickness at the heel and forefoot, in metres. */
  heel: number;
  forefoot: number;
  mark: 'arc' | 'panel' | 'none';
}

const LENGTH = 0.29;
const AROUND = 96;

type Curve = (t: number) => number;

function curve(keys: readonly (readonly [number, number])[]): Curve {
  return (t) => {
    if (t <= keys[0]![0]) return keys[0]![1];
    for (let i = 0; i + 1 < keys.length; i++) {
      const [a, va] = keys[i]!;
      const [b, vb] = keys[i + 1]!;
      if (t <= b) return lerp(va, vb, smoothstep(a, b, t));
    }
    return keys[keys.length - 1]![1];
  };
}

const plan = curve([
  [0, 0.031],
  [0.18, 0.0345],
  [0.4, 0.0335],
  [0.68, 0.0475],
  [0.8, 0.046],
  [1, 0.034],
]);

/** Half width of the last, heel (0) to toe (1). */
const halfWidth = (t: number) => {
  const heel = Math.sqrt(Math.max(0, 1 - (1 - clamp(t / 0.11, 0, 1)) ** 2));
  const toe = Math.sqrt(Math.max(0, 1 - clamp((t - 0.8) / 0.2, 0, 1) ** 2.3));
  return plan(t) * heel * toe;
};
const centreLine = curve([
  [0, 0.001],
  [0.3, 0.003],
  [0.62, 0.001],
  [1, -0.011],
]);

/** The outline, walked once around: 0 = heel, 0.5 = toe, outer side first. */
function outline(s: number): [x: number, z: number, t: number] {
  const side = s < 0.5 ? 1 : -1;
  const k = s < 0.5 ? s * 2 : 2 - s * 2;
  const t = (1 - Math.cos(k * Math.PI)) / 2;
  return [centreLine(t) + side * halfWidth(t), (t - 0.5) * LENGTH, t];
}

function inset(s: number, d: number): [number, number, number] {
  const [x, z, t] = outline(s);
  const [ax, az] = outline((s + 0.004) % 1);
  const [bx, bz] = outline((s - 0.004 + 1) % 1);
  const tx = ax - bx;
  const tz = az - bz;
  const l = Math.hypot(tx, tz) || 1;
  return [x - (tz / l) * d, z + (tx / l) * d, t];
}

type Loop = Vec3[];

function loft(loops: Loop[], closed = true, shade: (row: number) => number = () => 1): Mesh {
  const n = loops[0]!.length;
  const cols = closed ? n + 1 : n;
  const position = new Float32Array(loops.length * cols * 3);
  const uv = new Float32Array(loops.length * cols * 2);
  const color = new Float32Array(loops.length * cols * 3);
  const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let along = 0;
  loops.forEach((loop, r) => {
    if (r > 0) along += gap(loop[0]!, loops[r - 1]![0]!);
    let around = 0;
    for (let c = 0; c < cols; c++) {
      const p = loop[c % n]!;
      if (c > 0) around += gap(p, loop[c - 1]!);
      const k = r * cols + c;
      position.set(p, k * 3);
      uv.set([around, along], k * 2);
      color.fill(shade(r), k * 3, k * 3 + 3);
    }
  });
  const index: number[] = [];
  for (let r = 0; r + 1 < loops.length; r++)
    for (let c = 0; c + 1 < cols; c++) {
      const a = r * cols + c;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  const idx = new Uint32Array(index);
  const normal = vertexNormals(position, idx);
  if (closed)
    for (let r = 0; r < loops.length; r++) {
      const a = r * cols * 3;
      const b = a + n * 3;
      const s: Vec3 = [normal[a]! + normal[b]!, normal[a + 1]! + normal[b + 1]!, normal[a + 2]! + normal[b + 2]!];
      const l = Math.hypot(...s) || 1;
      for (let k = 0; k < 3; k++) normal[a + k] = normal[b + k] = s[k]! / l;
    }
  return { position, normal, uv, color, index: idx };
}

function bezier(a: Vec3, b: Vec3, c: Vec3, d: Vec3, t: number): Vec3 {
  const m = 1 - t;
  const w0 = m * m * m;
  const w1 = 3 * m * m * t;
  const w2 = 3 * m * t * t;
  const w3 = t * t * t;
  return [
    a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3,
    a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3,
    a[2] * w0 + b[2] * w1 + c[2] * w2 + d[2] * w3,
  ];
}

/**
 * Left shoe. Sole plane at y = 0, centred on the anchor, toe towards +z. The
 * app mirrors it for the right foot, so one file serves the pair.
 */
export function buildShoe(style: ShoeStyle): Parts {
  const parts: Parts = new Map();
  const spring = (t: number) => 0.011 * smoothstep(0.74, 1, t) ** 1.6 + 0.004 * (1 - smoothstep(0, 0.12, t));
  const soleTop = (t: number) => lerp(style.heel, style.forefoot, smoothstep(0.15, 0.75, t)) + spring(t);
  const loopAt = (fn: (s: number) => Vec3): Loop => Array.from({ length: AROUND }, (_, i) => fn(i / AROUND));
  const wall = (out: number, h: (t: number) => number) =>
    loopAt((s) => {
      const [x, z, t] = inset(s, -out);
      return [x, h(t), z];
    });

  // Outsole: bottom cap, tread edge, then a lip under the midsole.
  const bottom = loopAt((s) => {
    const [, z, t] = outline(s);
    return [centreLine(t), spring(t), z * 0.96];
  });
  addPart(
    parts,
    'rubber',
    loft([
      bottom,
      wall(-0.006, spring),
      wall(0.0005, (t) => spring(t) + 0.0015),
      wall(0.0012, (t) => spring(t) + 0.006),
      wall(0.0002, (t) => spring(t) + 0.0075),
    ]),
  );
  const mid = (k: number) => (t: number) => lerp(spring(t) + 0.0075, soleTop(t), k);
  const profile: [number, number][] = [
    [0.0002, 0],
    [0.0026, 0.12],
    [0.0042, 0.4],
    [0.0036, 0.68],
    [0.0022, 0.72],
    [0.003, 0.78],
    [0.0018, 0.95],
    [-0.0015, 1.04],
    [-0.005, 1.04],
  ];
  addPart(parts, 'sole', loft(profile.map(([out, k]) => wall(out, mid(k)))));

  // Upper: rises from the sole and closes over the toe to the throat.
  const throatEnd = 0.7;
  const collarEnd = style.laces ? 0.43 : 0.46;
  const c = style.collar;
  const topHeight = curve([
    [0.045, c],
    [0.2, c - 0.02],
    [0.3, c - 0.017],
    [collarEnd, Math.max(0.083, c - 0.012)],
    [0.56, 0.079],
    [throatEnd, 0.058],
  ]);
  const topLine = (s: number): Vec3 => {
    const side = s < 0.5 ? 1 : -1;
    const k = s < 0.5 ? s * 2 : 2 - s * 2;
    const t = lerp(0.045, throatEnd, (1 - Math.cos(k * Math.PI)) / 2);
    const back = smoothstep(0.045, 0.12, t);
    const collarHalf = 0.0295 * Math.sqrt(1 - (1 - back) ** 2);
    const end = clamp((t - throatEnd + 0.05) / 0.05, 0, 1);
    const throat = lerp(0.0155, 0.0105, smoothstep(collarEnd, throatEnd, t)) * Math.sqrt(Math.max(0, 1 - end ** 2));
    const half = lerp(collarHalf, throat, smoothstep(collarEnd - 0.06, collarEnd + 0.03, t));
    return [centreLine(t) + side * half, topHeight(t), (t - 0.5) * LENGTH];
  };
  const upperPoint = (s: number, v: number): Vec3 => {
    const [fx, fz, t] = inset(s, 0.0025);
    const foot: Vec3 = [fx, soleTop(t) - 0.001, fz];
    const top = topLine(s);
    const toe = smoothstep(0.62, 0.98, t);
    const heel = 1 - smoothstep(0, 0.12, t);
    const [ox, oz] = inset(s, lerp(-0.0015, 0.002, heel));
    const c1: Vec3 = [ox, foot[1] + lerp(0.022, 0.034, toe), oz];
    const inward = lerp(0.55, 0.36, toe);
    const c2: Vec3 = [lerp(top[0], fx, inward * (1 - heel * 0.4)), top[1] - lerp(0.008, -0.002, toe), lerp(top[2], fz, inward)];
    return bezier(foot, c1, c2, top, v);
  };
  const rows = 18;
  addPart(
    parts,
    'shell',
    loft(
      Array.from({ length: rows + 1 }, (_, r) => loopAt((s) => upperPoint(s, r / rows))),
      true,
      (r) => lerp(0.72, 1, smoothstep(0, 3, r)),
    ),
  );

  // Padded rim rolls in, then the lining drops into the shoe.
  const roll: [inward: number, up: number, shade: number][] = [
    [0, 0, 1],
    [-0.0008, 0.0026, 1],
    [0.002, 0.0046, 0.95],
    [0.005, 0.003, 0.8],
    [0.0062, -0.004, 0.55],
    [0.006, -0.018, 0.35],
    [0.004, -0.04, 0.22],
  ];
  const rim = roll.map(([inward, up]) =>
    loopAt((s) => {
      const p = topLine(s);
      const t = p[2] / LENGTH + 0.5;
      const axis = centreLine(t);
      const dir = Math.sign(p[0] - axis) || 1;
      const pad = t < collarEnd ? 1 : 0.35;
      const w = Math.abs(p[0] - axis);
      return [axis + dir * Math.max(0, w - inward * pad), p[1] + up * pad, p[2] + (t < 0.1 ? inward * 0.9 : 0)];
    }),
  );
  addPart(
    parts,
    'lining',
    loft(rim, true, (r) => roll[r]![2]),
  );

  /** A raised overlay that follows the upper between edges given in (s, v). */
  const overlay = (name: string, map: (a: number, b: number) => [number, number], na: number, nb: number, lift: number) => {
    const wrap = (s: number) => ((s % 1) + 1) % 1;
    const loops: Loop[] = [];
    for (let j = -1; j <= nb + 1; j++) {
      const line: Loop = [];
      for (let i = -1; i <= na + 1; i++) {
        const edge = i < 0 || j < 0 || i > na || j > nb;
        const [s, v] = map(clamp(i / na, 0, 1), clamp(j / nb, 0, 1));
        const p = upperPoint(wrap(s), v);
        const q = upperPoint(wrap(s + 0.004), v);
        const v1 = Math.min(1, v + 0.02);
        const r1 = upperPoint(wrap(s), v1);
        const r0 = upperPoint(wrap(s), v1 - 0.02);
        const u: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const w: Vec3 = [r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]];
        const n: Vec3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
        const d = (edge ? -0.0008 : lift) / (Math.hypot(...n) || 1);
        line.push([p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]);
      }
      loops.push(line);
    }
    addPart(parts, name, loft(loops, false));
  };
  // Heel counter and toe cap.
  overlay('trim', (a, b) => [lerp(-0.055, 0.055, a), lerp(0.02, 1, b) * (1 - 0.18 * Math.abs(a - 0.5))], 14, 12, 0.0011);
  overlay('shell', (a, b) => [lerp(0.385, 0.615, a), lerp(0, 0.4 + 0.16 * Math.sin(a * Math.PI), b)], 26, 8, 0.0009);
  for (const side of [1, -1]) {
    const at = (s: number) => (side > 0 ? s : 1 - s);
    const flip = (a: number) => (side > 0 ? a : 1 - a);
    // Eyestay, then the side mark.
    if (style.laces) overlay('shell', (a, b) => [at(lerp(0.275, 0.385, flip(a))), lerp(0.74, 1, b)], 12, 5, 0.0013);
    if (style.mark === 'arc')
      overlay(
        'trim',
        (a, b) => {
          const k = flip(a);
          return [at(lerp(0.15, 0.335, k)), lerp(0.2, 0.62, Math.sin(k * Math.PI) ** 0.8) + (b - 0.5) * lerp(0.2, 0.07, k)];
        },
        22,
        3,
        0.0014,
      );
    if (style.mark === 'panel')
      overlay('trim', (a, b) => [at(lerp(0.19, 0.3, flip(a)) + b * 0.035), lerp(0.08, 0.72, b)], 8, 8, 0.0012);
  }

  // Tongue, sitting just under the throat and standing up past the collar.
  const tongueRows = 12;
  const tongueTop = style.laces ? 0.36 : 0.4;
  const tongueHeight = curve([
    [0, 0.053],
    [0.45, 0.077],
    [0.8, Math.max(0.09, c - 0.002)],
    [1, c + 0.013],
  ]);
  const tongue = Array.from({ length: tongueRows + 1 }, (_, r): Loop => {
    const k = r / tongueRows;
    const t = lerp(throatEnd - 0.02, tongueTop, k);
    const half = lerp(0.014, 0.027, smoothstep(0, 0.8, k));
    return Array.from({ length: 13 }, (_unused, i): Vec3 => {
      const a = (i / 12) * 2 - 1;
      return [centreLine(t) - a * half, tongueHeight(k) - a * a * lerp(0.002, 0.009, k), (t - 0.5) * LENGTH - a * a * 0.004 * k];
    });
  });
  const behind = tongue.map((l) => l.map((p): Vec3 => [p[0], p[1] - 0.003, p[2] - 0.006])).reverse();
  addPart(
    parts,
    style.laces ? 'shell' : 'lining',
    loft([...tongue, ...behind], false, (r) => (r > tongueRows ? 0.5 : lerp(0.6, 1, smoothstep(0, 5, r)))),
  );

  if (style.laces) {
    const high = c > 0.11;
    const bars = high ? 7 : 6;
    const laceHeight = curve([
      [0, 0.068],
      [0.5, 0.083],
      [1, 0.0885],
    ]);
    for (let i = 0; i < bars; i++) {
      const k = i / (bars - 1);
      const t = lerp(throatEnd - 0.045, collarEnd + 0.005, k);
      const y = laceHeight(k) + (high ? 0.008 * k : 0);
      const half = lerp(0.0165, 0.0205, k);
      const z = (t - 0.5) * LENGTH;
      const axis = centreLine(t);
      const top = i === bars - 1;
      const cross = top ? 0 : 0.011;
      for (const dir of top ? [1] : [1, -1]) {
        const path = Array.from({ length: 9 }, (_, j): Vec3 => {
          const a = (j / 8) * 2 - 1;
          const over = dir > 0 ? 0.0012 : 0;
          return [axis + a * half, y + 0.0035 - a * a * 0.0055 + over + cross * 0.25 * a * dir, z - a * dir * cross * 0.8];
        });
        addPart(parts, 'cord', tube(path, 0.00235, 1, 6));
      }
      for (const side of [1, -1]) {
        const eye = Array.from({ length: 9 }, (_, j): Vec3 => {
          const a = (j / 8) * Math.PI * 2;
          return [axis + side * half + Math.cos(a) * 0.0024, y - 0.001 - side * Math.cos(a) * 0.0014, z + Math.sin(a) * 0.003];
        });
        addPart(parts, 'metal', tube(eye, 0.0009, 1, 5));
      }
    }
  }

  // The insole keeps the shoe from looking bottomless.
  const insoleY = (t: number) => soleTop(t) + 0.004;
  const spine = loopAt((s) => {
    const [, z, t] = outline(s);
    return [centreLine(t), insoleY(t), z * 0.9];
  });
  addPart(
    parts,
    'lining',
    loft([wall(-0.006, insoleY), spine], true, () => 0.3),
  );
  return parts;
}
