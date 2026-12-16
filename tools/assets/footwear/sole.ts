import { lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { addPart, type Parts } from '../surface/geo.ts';
import type { ShoeForm } from './form.ts';
import { centreLine, inset, loft, loopAt, outline, type Loop } from './last.ts';

/** Outline pushed out by `out` metres, at a height that depends on position. */
export const wall = (out: number | ((t: number) => number), h: (t: number) => number): Loop =>
  loopAt((s) => {
    const [, , t0] = outline(s);
    const [x, z, t] = inset(s, -(typeof out === 'number' ? out : out(t0)));
    return [x, h(t), z];
  });

/** Outsole, midsole and the insole you see when you look in. */
export function addSole(parts: Parts, form: ShoeForm): void {
  const { spring, soleTop, style } = form;
  const runner = style.shape === 'runner';
  const leather = style.shape === 'boot' || style.shape === 'loafer';
  const bottom = loopAt((s): Vec3 => {
    const [, z, t] = outline(s);
    return [centreLine(t), spring(t), z * 0.96];
  });
  const tread = leather ? 0.009 : 0.006;
  addPart(
    parts,
    'rubber',
    loft([
      bottom,
      wall(-0.006, spring),
      wall(0.0005, (t) => spring(t) + 0.0015),
      wall(0.0012, (t) => spring(t) + tread),
      wall(0.0002, (t) => spring(t) + tread + 0.0015),
    ]),
  );
  const mid = (k: number) => (t: number) => lerp(spring(t) + tread + 0.0015, soleTop(t), k);
  /** A runner's midsole flares at the heel and waves along its side. */
  const flare = (out: number, k: number) => (t: number) =>
    out +
    (runner ? (0.0075 * (1 - smoothstep(0.1, 0.5, t)) + 0.003) * Math.sin(Math.min(1, k) * Math.PI) ** 0.8 : 0) +
    (runner && k > 0.2 && k < 0.8 ? 0.0014 * Math.sin(t * 34) : 0);
  const profile: [out: number, k: number][] = leather
    ? [
        [0.0002, 0],
        [0.003, 0.15],
        [0.0034, 0.85],
        [0.002, 1],
        [-0.005, 1.02],
      ]
    : [
        [0.0002, 0],
        [0.0026, 0.12],
        [0.0042, 0.4],
        [0.0036, 0.68],
        [runner ? 0.0034 : 0.0022, 0.72],
        [0.003, 0.78],
        [0.0018, 0.95],
        [-0.0015, 1.04],
        [-0.005, 1.04],
      ];
  addPart(parts, leather ? 'rubber' : 'sole', loft(profile.map(([out, k]) => wall(flare(out, k), mid(k)))));

  const insole = (t: number) => soleTop(t) + 0.004;
  const spine = loopAt((s): Vec3 => {
    const [, z, t] = outline(s);
    return [centreLine(t), insole(t), z * 0.9];
  });
  addPart(
    parts,
    'lining',
    loft([wall(-0.006, insole), spine], true, () => (style.shape === 'slide' ? 0.95 : 0.3)),
  );
}
