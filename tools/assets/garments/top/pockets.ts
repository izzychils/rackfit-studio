import { lerp } from '../../core/sdf.ts';
import { addPart, type Parts } from '../../surface/geo.ts';
import type { Surface } from '../../surface/surface.ts';
import { button, patch, spotLine, stitches, type Spot } from '../../surface/trims.ts';
import type { CutTop } from './cut.ts';
import type { TopStyle } from './style.ts';
import type { Tools } from './trim.ts';

type Shape = (a: number, b: number) => Spot;

export function addPockets(parts: Parts, s: Surface, { front, plan }: CutTop, style: TopStyle, { at }: Tools): void {
  const rect =
    (x0: number, x1: number, y0: number, y1: number, skew = 0): Shape =>
    (a, b) =>
      at(lerp(x0, x1, a) + skew * (b - 0.5), lerp(y0, y1, b));

  /** Thread just inside the edge. An open pocket is not sewn along its top. */
  const outline = (map: Shape, inset: number, height: number, open = true) => {
    const path = [
      ...spotLine([inset, 1], [inset, inset], 14),
      ...spotLine([inset, inset], [1 - inset, inset], 12),
      ...spotLine([1 - inset, inset], [1 - inset, 1], 14),
      ...(open ? [] : spotLine([1 - inset, 1 - inset], [inset, 1 - inset], 12)),
    ];
    addPart(
      parts,
      'stitch',
      stitches(
        s,
        front,
        path.map(([a, b]) => map(a, b)),
        height,
      ),
    );
  };

  const chestY = plan.length - 0.285;
  const chest = (side: number, flap: boolean) => {
    const bag = rect(side * 10 - 5.6, side * 10 + 5.6, chestY - 0.08, chestY + 0.052);
    addPart(parts, 'shell', patch(s, front, bag, 10, 11, 0.0024, { puff: 0.0016 }));
    outline(bag, 0.05, 0.0034);
    if (!flap) return;
    const lid = rect(side * 10 - 5.9, side * 10 + 5.9, chestY + 0.012, chestY + 0.064);
    addPart(parts, 'shell', patch(s, front, lid, 10, 5, 0.0052));
    outline(lid, 0.06, 0.0062, false);
    addPart(parts, 'button', button(s, front, ...at(side * 10, chestY + 0.024), 0.0058, 0.0094));
  };

  switch (style.pockets) {
    case 'chest':
      chest(1, false);
      break;
    case 'chest-pair':
      chest(-1, true);
      chest(1, true);
      break;
    case 'welt':
      for (const side of [-1, 1]) {
        const welt = rect(side * 13.5 - 1, side * 13.5 + 1, 0.115, 0.265, side * -5);
        addPart(parts, 'trim', patch(s, front, welt, 4, 12, 0.003));
        outline(welt, 0.12, 0.0038, false);
      }
      break;
    case 'patch':
      chest(1, false);
      for (const side of [-1, 1]) {
        const bag = rect(side * 13 - 8, side * 13 + 8, 0.06, 0.245);
        addPart(parts, 'shell', patch(s, front, bag, 12, 14, 0.0026, { puff: 0.003 }));
        outline(bag, 0.045, 0.0046);
      }
      break;
    case 'kangaroo': {
      const low = plan.ribHem + 0.006;
      // The hand openings slant in, like a real kangaroo pocket.
      const pouch: Shape = (a, b) =>
        at(lerp(-1, 1, a) * (b < 0.35 ? 16.5 : lerp(16.5, 10, (b - 0.35) / 0.65)), lerp(low, low + 0.2, b));
      addPart(parts, 'shell', patch(s, front, pouch, 24, 16, 0.0038, { puff: 0.005 }));
      outline(pouch, 0.025, 0.0062, false);
      break;
    }
    case 'none':
  }
}
