import type { Body } from '../body/index.ts';
import { lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { add, addPart, sheet, unit, type Parts } from '../surface/geo.ts';
import { tube } from '../surface/trims.ts';
import { headForm, type HeadForm } from './head-form.ts';

const AROUND = 96;
const ring = (fn: (a: number) => Vec3): Vec3[] => Array.from({ length: AROUND }, (_, i) => fn((i / AROUND) * Math.PI * 2));

/** A soft crown from the band up to the top of the head. */
function addCrown(parts: Parts, at: HeadForm, band: (a: number) => number, loft: number, flat: number, panels: number): void {
  const rows = 18;
  const lift = (k: number) => 0.0055 + loft * Math.sin(Math.min(1, k * 1.15) * Math.PI) ** 0.7 + flat * smoothstep(0.7, 1, k);
  const point = (a: number, k: number): Vec3 => {
    // Each panel bows out a little between its seams.
    const bow = panels > 0 ? 0.0022 * Math.abs(Math.sin((a * panels) / 2)) * (1 - k ** 3) : 0;
    return at(a, lerp(band(a), Math.PI / 2 - 0.02, k), lift(k) + bow);
  };
  addPart(
    parts,
    'shell',
    sheet(
      Array.from({ length: rows + 1 }, (_, r) => ring((a) => point(a, r / rows))),
      { closed: true, flip: true },
    ),
  );
  addPart(
    parts,
    'lining',
    sheet(
      [0, 0.14].map((k) => ring((a) => at(a, lerp(band(a), Math.PI / 2, k), 0.0035))),
      { closed: true, light: () => 0.4 },
    ),
  );
  for (let p = 0; p < panels; p++) {
    const a = (p / panels) * Math.PI * 2;
    const seam = Array.from({ length: 14 }, (_, i) => point(a, (i / 13) * 0.97));
    addPart(parts, 'trim', tube(seam, 0.0007, 0.9, 5));
  }
}

/** A six-panel cap with a curved peak. Origin: head centre. */
export function buildCap(body: Body): Parts {
  const parts: Parts = new Map();
  const at = headForm(body);
  const band = (a: number) => lerp(0.16, -0.16, (1 - Math.cos(a)) / 2);
  addCrown(parts, at, band, 0.011, 0.002, 6);

  // The peak grows out of the front of the band and bends down at its sides.
  const spread = 1.02;
  const across = 30;
  const deep = 12;
  const surface = (i: number, j: number, under: boolean): Vec3 => {
    const u = (i / across) * 2 - 1;
    const k = j / deep;
    const root = at(u * spread, band(u * spread) + 0.015, 0.005);
    const out = 0.072 * Math.sqrt(Math.max(0, 1 - u ** 2 * 0.93)) * k;
    const dir = unit([Math.sin(u * spread) * 0.35, -0.16, 1]);
    const p = add(root, dir, out);
    return [p[0], p[1] - 0.02 * u * u * k - (under ? 0.0026 : 0), p[2]];
  };
  const row = (j: number, under: boolean) => Array.from({ length: across + 1 }, (_, i) => surface(i, j, under));
  const rows = [
    ...Array.from({ length: deep + 1 }, (_, j) => row(j, false)),
    ...Array.from({ length: deep + 1 }, (_, j) => row(deep - j, true)),
  ];
  addPart(parts, 'shell', sheet(rows, { light: (r) => (r > deep ? 0.5 : lerp(0.7, 1, smoothstep(0, 3, r))) }));
  for (const k of [0.35, 0.6, 0.85])
    addPart(
      parts,
      'stitch',
      sheet(
        [-0.0005, 0.0005].map((w) =>
          Array.from({ length: across - 3 }, (_, i) => add(surface(i + 2, k * deep, false), [0, 0.0007, w])),
        ),
        { uv: (r, c) => [c * 0.0052, r * 2 - 1] },
      ),
    );
  const top = at(0, Math.PI / 2 - 0.02, 0.011);
  addPart(
    parts,
    'trim',
    sheet(
      [0, 0.5, 0.85, 1].map((k) =>
        ring((a) => [
          top[0] + Math.cos(a) * 0.0065 * Math.cos((k * Math.PI) / 2),
          top[1] + 0.0035 * Math.sin((k * Math.PI) / 2),
          top[2] - Math.sin(a) * 0.0065 * Math.cos((k * Math.PI) / 2),
        ]),
      ),
      { closed: true, flip: true },
    ),
  );
  return parts;
}

/** A bucket hat: flat-topped crown and a brim that slopes down all round. */
export function buildBucketHat(body: Body): Parts {
  const parts: Parts = new Map();
  const at = headForm(body);
  const band = (a: number) => lerp(0.2, -0.08, (1 - Math.cos(a)) / 2);
  addCrown(parts, at, band, 0.012, 0.004, 4);
  const steps: [k: number, under: boolean, light: number][] = [
    ...Array.from({ length: 9 }, (_, i): [number, boolean, number] => [i / 8, false, lerp(0.75, 1, smoothstep(0, 2, i))]),
    ...Array.from({ length: 9 }, (_, i): [number, boolean, number] => [1 - i / 8, true, 0.45]),
  ];
  const brim = (a: number, k: number): Vec3 => {
    const root = at(a, band(a) + 0.03, 0.0062);
    const out = unit([root[0], 0, root[2]]);
    // A brim is cut full, so its edge rolls gently instead of lying flat.
    const wave = 0.003 * Math.sin(a * 5 + 0.8) * k;
    const p = add(root, out, 0.046 * k);
    return [p[0], p[1] - 0.034 * k + 0.006 * Math.sin(k * Math.PI) + wave, p[2]];
  };
  addPart(
    parts,
    'shell',
    sheet(
      steps.map(([k, under]) => ring((a) => add(brim(a, k), [0, under ? -0.0024 : 0, 0]))),
      { closed: true, light: (r) => steps[r]![2] },
    ),
  );
  for (const k of [0.2, 0.36, 0.52, 0.68, 0.84])
    addPart(
      parts,
      'stitch',
      sheet(
        [-0.011, 0.011].map((w) => ring((a) => add(brim(a, k + w), [0, 0.0008, 0]))),
        { closed: true, uv: (r, c) => [c * 0.0078, r * 2 - 1] },
      ),
    );
  return parts;
}
