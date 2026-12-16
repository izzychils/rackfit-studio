import { anatomy, jointOf, type Bone } from './anatomy.ts';

type V3 = [number, number, number];
/** Row-major rotation. */
type M3 = [V3, V3, V3];

const IDENTITY: M3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const apply = (m: M3, v: V3): V3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
const multiply = (a: M3, b: M3): M3 => {
  const column = (c: 0 | 1 | 2): V3 => [b[0][c], b[1][c], b[2][c]];
  return a.map((row) => [dot(row, column(0)), dot(row, column(1)), dot(row, column(2))]) as M3;
};

function around(axis: V3, angle: number): M3 {
  const [x, y, z] = unit(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

/** Shortest turn that takes direction `a` to direction `b`. */
function align(a: V3, b: V3): M3 {
  const [p, q] = [unit(a), unit(b)];
  return around(cross(p, q), Math.acos(Math.max(-1, Math.min(1, dot(p, q)))));
}

const degrees = (d: number) => (d * Math.PI) / 180;

/** How far the arms hang from the body. Cloth needs room to fall between them. */
export const ARM_ANGLE = degrees(15);

/** Sideways drift of the ankle per metre of leg. Keeps a gap for trousers. */
const LEG_SPREAD = 0.012;

interface Frame {
  turn: M3;
  from: V3;
  to: V3;
}

/**
 * Lowers the arms to a shop-mannequin stance: hands by the thighs, elbows
 * just bent, fingers relaxed. Works on rest positions in metres.
 */
export function strikePose(position: Float64Array): void {
  const { bones, weightStart, weightBone, weight, bodyVertices } = anatomy();
  const byName = new Map(bones.map((b) => [b.name, b]));
  const joint = new Map<Bone, { head: V3; tail: V3 }>(
    bones.map((b) => [b, { head: jointOf(position, b.head), tail: jointOf(position, b.tail) }]),
  );
  const bone = (name: string) => {
    const b = byName.get(name);
    if (!b) throw new Error(`No bone called ${name}`);
    return b;
  };
  const frames = new Map<Bone, Frame>();
  const extra = new Map<Bone, (current: M3) => M3>();

  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const shoulder = joint.get(bone(`upperarm01.${side}`))!.head;
    const elbow = joint.get(bone(`lowerarm01.${side}`))!.head;
    const wrist = joint.get(bone(`wrist.${side}`))!.head;
    const hang: V3 = [s * Math.sin(ARM_ANGLE), -Math.cos(ARM_ANGLE), -0.02];
    const reach: V3 = [s * Math.sin(ARM_ANGLE * 0.82), -Math.cos(ARM_ANGLE), 0.17];
    const upper = sub(elbow, shoulder);
    // The collarbone shares a little of the turn, as it does on a person.
    const whole = align(upper, hang);
    const share = align(upper, [upper[0] + (hang[0] * Math.hypot(...upper) - upper[0]) * 0.1, upper[1] * 1.04, upper[2]]);
    extra.set(bone(`shoulder01.${side}`), () => share);
    extra.set(bone(`upperarm01.${side}`), () => whole);
    extra.set(bone(`lowerarm01.${side}`), (current) => {
      const now = apply(current, sub(wrist, elbow));
      return multiply(align(now, reach), current);
    });
    // Palms turn in to face the thigh.
    const fingers = [1, 2, 3, 4, 5].map((f) => bone(`finger${f}-1.${side}`));
    const across = sub(joint.get(fingers[1]!)!.head, joint.get(fingers[4]!)!.head);
    const along = sub(joint.get(fingers[2]!)!.head, wrist);
    extra.set(bone(`wrist.${side}`), (current) => {
      const [a, l] = [apply(current, across), unit(apply(current, along))];
      const flat = unit(sub(a, [l[0] * dot(a, l), l[1] * dot(a, l), l[2] * dot(a, l)]));
      const want: V3 = [s * 0.12, 0, 1];
      const level = unit(sub(want, [l[0] * dot(want, l), l[1] * dot(want, l), l[2] * dot(want, l)]));
      return multiply(align(flat, level), current);
    });
    const palm = cross(along, across);
    for (let f = 2; f <= 5; f++)
      for (let k = 1; k <= 3; k++) {
        const b = bone(`finger${f}-${k}.${side}`);
        const curl = degrees([7, 15, 11][k - 1]! * (0.8 + f * 0.13)) * s;
        extra.set(b, (current) => multiply(around(apply(current, cross(along, palm)), curl), current));
      }
  }

  // Legs come in from the wide working stance. The feet stay flat on the floor.
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const hip = joint.get(bone(`upperleg01.${side}`))!.head;
    const ankle = joint.get(bone(`foot.${side}`))!.head;
    const leg = sub(ankle, hip);
    const turn = align(leg, [s * LEG_SPREAD * Math.hypot(...leg), leg[1], leg[2] * 0.4]);
    extra.set(bone(`upperleg01.${side}`), () => turn);
    extra.set(bone(`foot.${side}`), () => IDENTITY);
  }

  const solve = (b: Bone): Frame => {
    const known = frames.get(b);
    if (known) return known;
    const parent = b.parent ? byName.get(b.parent) : undefined;
    const p = parent ? solve(parent) : undefined;
    const { head } = joint.get(b)!;
    const turned = p ? apply(p.turn, sub(head, p.from)) : head;
    const to: V3 = p ? [turned[0] + p.to[0], turned[1] + p.to[1], turned[2] + p.to[2]] : head;
    const inherited = p?.turn ?? IDENTITY;
    const set = extra.get(b);
    const frame = { turn: set ? set(inherited) : inherited, from: head, to };
    frames.set(b, frame);
    return frame;
  };
  const list = bones.map(solve);

  const move = (p: V3, parts: readonly (readonly [Frame, number])[]): V3 => {
    const out: V3 = [0, 0, 0];
    let total = 0;
    for (const [f, w] of parts) {
      const t = apply(f.turn, sub(p, f.from));
      for (let k = 0; k < 3; k++) out[k]! += (t[k]! + f.to[k]!) * w;
      total += w;
    }
    return total > 0 ? [out[0] / total, out[1] / total, out[2] / total] : p;
  };
  const at = (v: number): V3 => [position[v * 3]!, position[v * 3 + 1]!, position[v * 3 + 2]!];
  for (let v = 0; v < bodyVertices; v++) {
    const parts: [Frame, number][] = [];
    for (let i = weightStart[v]!; i < weightStart[v + 1]!; i++) parts.push([list[weightBone[i]!]!, weight[i]!]);
    position.set(move(at(v), parts), v * 3);
  }
  // Joint markers travel with their own bone, so the skeleton can be read back.
  const done = new Set<number>();
  for (const [i, b] of bones.entries())
    for (const v of [...b.head, ...b.tail]) {
      if (v < bodyVertices || done.has(v)) continue;
      done.add(v);
      position.set(move(at(v), [[list[i]!, 1]]), v * 3);
    }
}

/** 1 for skin that moves with the arm, 0 for skin that stays with the body. */
export function armWeights(): Float32Array {
  const { bones, weightStart, weightBone, weight, bodyVertices } = anatomy();
  const arm = bones.map((b) => /^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(b.name));
  const out = new Float32Array(bodyVertices);
  for (let v = 0; v < bodyVertices; v++) {
    let total = 0;
    for (let i = weightStart[v]!; i < weightStart[v + 1]!; i++) {
      total += weight[i]!;
      if (arm[weightBone[i]!]) out[v]! += weight[i]!;
    }
    if (total > 0) out[v]! /= total;
  }
  return out;
}
