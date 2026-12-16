import { clamp, lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { addPart, type Parts } from '../surface/geo.ts';
import type { ShoeForm } from './form.ts';
import { centreLine, curve, LENGTH, loft, loopAt, type Loop } from './last.ts';

const ROWS = 20;

/** The outer skin, its padded rim, and the lining that drops into the shoe. */
export function addUpper(parts: Parts, form: ShoeForm): void {
  const { topLine, upper, collarEnd, style } = form;
  const boot = style.shape === 'boot';
  addPart(
    parts,
    'shell',
    loft(
      Array.from({ length: ROWS + 1 }, (_, r) => loopAt((s) => upper(s, r / ROWS))),
      true,
      (r) => lerp(0.72, 1, smoothstep(0, 3, r)),
    ),
  );
  const thin = style.shape === 'loafer' || boot ? 0.55 : 1;
  const roll: [inward: number, up: number, light: number][] = [
    [0, 0, 1],
    [-0.0008, 0.0026, 1],
    [0.002, 0.0046, 0.95],
    [0.005, 0.003, 0.8],
    [0.0062, -0.004, 0.55],
    [0.006, -0.018, 0.35],
    [boot ? 0.0075 : 0.004, boot ? -0.035 : -0.04, 0.22],
  ];
  const rim = roll.map(([inward, up]) =>
    loopAt((s): Vec3 => {
      const p = topLine(s);
      const t = p[2] / LENGTH + 0.5;
      const axis = boot ? 0.002 : centreLine(t);
      const dir = Math.sign(p[0] - axis) || 1;
      const pad = (t < collarEnd || boot ? 1 : 0.35) * thin;
      const w = Math.abs(p[0] - axis);
      const back = t < 0.1 ? inward * 0.9 * thin : boot && t > 0.46 ? -inward * 0.9 * thin : 0;
      return [axis + dir * Math.max(0, w - inward * pad), p[1] + up * pad, p[2] + back];
    }),
  );
  addPart(
    parts,
    'lining',
    loft(rim, true, (r) => roll[r]![2]),
  );
}

/** A raised overlay that follows the upper between edges given in (s, v). */
export function overlay(
  parts: Parts,
  form: ShoeForm,
  name: string,
  map: (a: number, b: number) => [s: number, v: number],
  na: number,
  nb: number,
  lift: number,
): void {
  const wrap = (s: number) => ((s % 1) + 1) % 1;
  const loops: Loop[] = [];
  for (let j = -1; j <= nb + 1; j++) {
    const line: Loop = [];
    for (let i = -1; i <= na + 1; i++) {
      const edge = i < 0 || j < 0 || i > na || j > nb;
      const [s, v] = map(clamp(i / na, 0, 1), clamp(j / nb, 0, 1));
      const p = form.upper(wrap(s), v);
      const q = form.upper(wrap(s + 0.004), v);
      const v1 = Math.min(1, v + 0.02);
      const r1 = form.upper(wrap(s), v1);
      const r0 = form.upper(wrap(s), v1 - 0.02);
      const u: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const w: Vec3 = [r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]];
      const n: Vec3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      const d = (edge ? -0.0008 : lift) / (Math.hypot(...n) || 1);
      line.push([p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]);
    }
    loops.push(line);
  }
  addPart(parts, name, loft(loops, false));
}

/** Heel counter, toe cap, eyestays and the maker's mark on each side. */
export function addOverlays(parts: Parts, form: ShoeForm): void {
  const { style } = form;
  const add = (name: string, map: (a: number, b: number) => [number, number], na: number, nb: number, lift: number) =>
    overlay(parts, form, name, map, na, nb, lift);
  if (style.shape === 'boot') {
    // Elastic gussets, and a pull loop at the back.
    for (const at of [0.235, 0.765])
      add('rib', (a, b) => [at + (a - 0.5) * lerp(0.07, 0.11, b), lerp(0.56, 0.985, b)], 10, 14, 0.0009);
    add('trim', (a, b) => [(a - 0.5) * 0.022, lerp(0.84, 1, b)], 4, 4, 0.0022);
    return;
  }
  if (style.shape === 'loafer') {
    // Apron seam around the toe, then the strap across it.
    add('trim', (a, b) => [lerp(0.33, 0.67, a), lerp(0.69, 0.74, b)], 30, 2, 0.0012);
    add('shell', (a, b) => [lerp(0.24, 0.76, a), lerp(0.78, 0.985, b)], 34, 6, 0.0021);
    add('trim', (a, b) => [(a - 0.5) * 0.09, lerp(0.05, 0.9, b)], 12, 10, 0.0009);
    return;
  }
  add('trim', (a, b) => [lerp(-0.055, 0.055, a), lerp(0.02, 1, b) * (1 - 0.18 * Math.abs(a - 0.5))], 14, 12, 0.0011);
  add('shell', (a, b) => [lerp(0.385, 0.615, a), lerp(0, 0.4 + 0.16 * Math.sin(a * Math.PI), b)], 26, 8, 0.0009);
  for (const side of [1, -1]) {
    const at = (s: number) => (side > 0 ? s : 1 - s);
    const flip = (a: number) => (side > 0 ? a : 1 - a);
    if (style.laces) add('shell', (a, b) => [at(lerp(0.275, 0.385, flip(a))), lerp(0.74, 1, b)], 12, 5, 0.0013);
    if (style.mark === 'arc')
      add(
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
      add('trim', (a, b) => [at(lerp(0.19, 0.3, flip(a)) + b * 0.035), lerp(0.08, 0.72, b)], 8, 8, 0.0012);
    if (style.mark === 'wave')
      for (const row of [0, 1])
        add(
          'trim',
          (a, b) => {
            const k = flip(a);
            return [
              at(lerp(0.1, 0.36, k)),
              0.24 + row * 0.22 + 0.12 * Math.sin(k * Math.PI * 1.6) + (b - 0.5) * lerp(0.1, 0.05, k),
            ];
          },
          24,
          3,
          0.0013,
        );
  }
}

/** Sits just under the throat and stands up past the collar. */
export function addTongue(parts: Parts, { style, throatEnd }: ShoeForm): void {
  const rows = 12;
  const top = style.laces ? 0.36 : 0.4;
  const high = Math.max(0, style.collar - 0.1);
  const height = curve([
    [0, 0.053],
    [0.45, 0.077 + high * 0.45],
    [0.8, Math.max(0.09, style.collar - 0.002)],
    [1, style.collar + 0.013],
  ]);
  const face = Array.from({ length: rows + 1 }, (_, r): Loop => {
    const k = r / rows;
    const t = lerp(throatEnd - 0.02, top, k);
    const half = lerp(0.014, 0.027, smoothstep(0, 0.8, k));
    return Array.from({ length: 13 }, (_unused, i): Vec3 => {
      const a = (i / 12) * 2 - 1;
      return [centreLine(t) - a * half, height(k) - a * a * lerp(0.002, 0.009, k), (t - 0.5) * LENGTH - a * a * 0.004 * k];
    });
  });
  const behind = face.map((l) => l.map((p): Vec3 => [p[0], p[1] - 0.003, p[2] - 0.006])).reverse();
  addPart(
    parts,
    style.laces ? 'shell' : 'lining',
    loft([...face, ...behind], false, (r) => (r > rows ? 0.5 : lerp(0.6, 1, smoothstep(0, 5, r)))),
  );
}
