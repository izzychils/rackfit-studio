import type { Body } from '../body/index.ts';
import { lerp, smoothstep } from '../core/sdf.ts';
import { sheet, type Parts } from '../surface/geo.ts';
import { headForm } from './head-form.ts';

const AROUND = 96;

interface Row {
  elevation: (around: number) => number;
  out: number;
  light: number;
}

/** A rib-knit beanie offset from the head it was made for. Origin: head centre. */
export function buildBeanie(body: Body): Parts {
  const surface = headForm(body);
  // Lower at the nape than at the brow.
  const brim = (a: number) => lerp(0.1, -0.4, (1 - Math.cos(a)) / 2);
  const build = (rows: Row[]) =>
    sheet(
      rows.map((row) =>
        Array.from({ length: AROUND }, (_, i) => {
          const a = (i / AROUND) * Math.PI * 2;
          return surface(a, row.elevation(a), row.out);
        }),
      ),
      { closed: true, flip: true, light: (r) => rows[r]!.light, uv: (r, c) => [(c / AROUND) * 0.56, r * 0.012] },
    );
  const top = Math.PI / 2 - 0.02;
  const crown = build(
    Array.from({ length: 22 }, (_, j) => {
      const k = j / 21;
      return {
        elevation: (a: number) => lerp(brim(a) + 0.05, top, k),
        out: 0.008 + 0.013 * smoothstep(0.45, 1, k),
        light: lerp(0.7, 1, smoothstep(0, 0.3, k)),
      };
    }),
  );
  const fold = 0.56;
  const at = (offset: number, out: number, light: number): Row => ({ elevation: (a) => brim(a) + offset, out, light });
  const cuff = build([
    at(0.02, 0.003, 0.4),
    at(-0.01, 0.009, 0.75),
    at(0.02, 0.0145, 0.95),
    ...Array.from({ length: 6 }, (_, j) => at(lerp(0.06, fold - 0.05, j / 5), 0.016, 1)),
    at(fold, 0.0145, 0.95),
    at(fold + 0.01, 0.008, 0.5),
  ]);
  return new Map([
    ['rib', crown],
    ['cuff', cuff],
  ]);
}
