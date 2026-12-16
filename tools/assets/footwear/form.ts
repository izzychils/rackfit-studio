import { clamp, lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { bezier, centreLine, curve, inset, LENGTH } from './last.ts';
import type { ShoeStyle } from './style.ts';

/** The shape every part of one shoe is built on. */
export interface ShoeForm {
  style: ShoeStyle;
  /** How far the toe and heel lift off the ground. */
  spring: (t: number) => number;
  soleTop: (t: number) => number;
  /** Where the laces or the opening end, heel (0) to toe (1). */
  throatEnd: number;
  collarEnd: number;
  topLine: (s: number) => Vec3;
  /** A point on the upper: s around the outline, v from sole to opening. */
  upper: (s: number, v: number) => Vec3;
}

export function shoeForm(style: ShoeStyle): ShoeForm {
  const runner = style.shape === 'runner';
  const boot = style.shape === 'boot';
  const loafer = style.shape === 'loafer';
  const spring = (t: number) =>
    (runner ? 0.019 : boot || loafer ? 0.007 : 0.011) * smoothstep(runner ? 0.62 : 0.74, 1, t) ** 1.6 +
    (runner ? 0.009 : 0.004) * (1 - smoothstep(0, runner ? 0.18 : 0.12, t));
  const soleTop = (t: number) => lerp(style.heel, style.forefoot, smoothstep(0.15, 0.75, t)) + spring(t);
  const c = style.collar;
  const throatEnd = boot ? 0.5 : loafer ? 0.6 : 0.7;
  const collarEnd = boot ? 0.44 : style.laces ? 0.43 : 0.46;
  const topHeight = boot
    ? curve([
        [0.045, c],
        [0.25, c - 0.004],
        [throatEnd, c - 0.002],
      ])
    : curve([
        [0.045, c],
        [0.2, c - (loafer ? 0.012 : 0.02)],
        [0.3, c - (loafer ? 0.014 : 0.017)],
        [collarEnd, loafer ? 0.062 : Math.max(0.083, c - 0.012)],
        [0.56, loafer ? 0.061 : 0.079 + Math.max(0, c - 0.1) * 0.42],
        [throatEnd, loafer ? 0.06 : 0.058],
      ]);

  const topLine = (s: number): Vec3 => {
    const side = s < 0.5 ? 1 : -1;
    const k = s < 0.5 ? s * 2 : 2 - s * 2;
    const ease = (1 - Math.cos(k * Math.PI)) / 2;
    if (boot) {
      // An oval shaft, leaning back a touch, wide enough for an ankle.
      const a = k * Math.PI;
      const z = lerp(0.05, throatEnd, 0.5);
      const reach = (throatEnd - 0.05) / 2;
      const t = z - Math.cos(a) * reach;
      return [0.002 + side * 0.043 * Math.sin(a), topHeight(t), (t - 0.5) * LENGTH - 0.004];
    }
    const t = lerp(0.045, throatEnd, ease);
    const back = smoothstep(0.045, 0.12, t);
    const collarHalf = 0.0295 * Math.sqrt(1 - (1 - back) ** 2);
    const end = clamp((t - throatEnd + 0.05) / 0.05, 0, 1);
    const round = Math.sqrt(Math.max(0, 1 - end ** 2));
    const throat = loafer
      ? lerp(0.03, 0.026, smoothstep(collarEnd, throatEnd, t)) * round
      : lerp(0.0155, 0.0105, smoothstep(collarEnd, throatEnd, t)) * round;
    const half = lerp(collarHalf, throat, smoothstep(collarEnd - 0.06, collarEnd + 0.03, t));
    return [centreLine(t) + side * half, topHeight(t), (t - 0.5) * LENGTH];
  };

  const upper = (s: number, v: number): Vec3 => {
    const [fx, fz, t] = inset(s, 0.0025);
    const foot: Vec3 = [fx, soleTop(t) - 0.001, fz];
    const top = topLine(s);
    const toe = smoothstep(0.62, 0.98, t);
    const heel = 1 - smoothstep(0, 0.12, t);
    const [ox, oz] = inset(s, lerp(-0.0015, 0.002, heel));
    const c1: Vec3 = [ox, foot[1] + lerp(0.022, runner ? 0.03 : 0.034, toe), oz];
    const inward = lerp(0.55, loafer ? 0.42 : 0.36, toe);
    const c2: Vec3 = boot
      ? [lerp(top[0], fx, 0.12), lerp(foot[1], top[1], lerp(0.5, 0.2, toe)), lerp(top[2], fz, 0.1 * toe)]
      : [lerp(top[0], fx, inward * (1 - heel * 0.4)), top[1] - lerp(0.008, -0.002, toe), lerp(top[2], fz, inward)];
    return bezier(foot, c1, c2, top, v);
  };
  return { style, spring, soleTop, throatEnd, collarEnd, topLine, upper };
}
