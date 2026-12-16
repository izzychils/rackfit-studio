import type { Panel } from '../../cloth/model.ts';
import { lerp } from '../../core/sdf.ts';
import { add, addPart, type Parts } from '../../surface/geo.ts';
import type { Surface } from '../../surface/surface.ts';
import { button, panelEdge, patch, spotLine, stitches, tube, turnedEdge, type Spot } from '../../surface/trims.ts';
import type { CutTrousers } from './cut.ts';
import type { TrouserStyle } from './style.ts';

type Shape = (a: number, b: number) => Spot;

/** Adds the waistband, fly, pockets and hems, placed in real centimetres. */
export function trimTrousers(parts: Parts, s: Surface, cut: CutTrousers, style: TrouserStyle): void {
  const { plan, panels } = cut;
  const last = plan.half;
  /** Centimetres from the centre seam, and metres up from the hem. */
  const at = (cm: number, y: number): Spot => [last - (cm / 100 / plan.widthAt(y)) * last, plan.rowAt(y)];
  const sew = (panel: Panel, path: Spot[], height = 0.0007) => addPart(parts, 'stitch', stitches(s, panel, path, height));
  const outline = (panel: Panel, map: Shape, height: number, inset = 0.05) =>
    sew(
      panel,
      [
        ...spotLine([inset, 1], [inset, inset], 12),
        ...spotLine([inset, inset], [1 - inset, inset], 12),
        ...spotLine([1 - inset, inset], [1 - inset, 1], 12),
      ].map(([a, b]) => map(a, b)),
      height,
    );

  for (const p of panels) {
    addPart(parts, plan.ribRows > 0 ? 'rib' : 'shell', turnedEdge(s, p, ...panelEdge(p, 'bottom'), plan.thickness + 0.003));
    if (plan.ribRows === 0) sew(p, spotLine([0, plan.rowAt(0.022)], [last, plan.rowAt(0.022)], last));
    addWaist(parts, s, p, cut, style);
    if (style.topstitch) sew(p, spotLine([0.7, plan.ribRows + 1], [0.7, plan.rowAt(plan.waistY - 0.045)], 40));
    if (style.crease) {
      const fold = spotLine([last * 0.5, 1], [last * 0.5, plan.rowAt(plan.waistY - 0.06)], 60);
      addPart(parts, 'shell', crease(s, p, fold));
    }
  }
  const [fl, bl, fr, br] = panels;
  if (style.elastic) addDrawcord(parts, s, [fl, fr], cut);
  else addFly(parts, s, fl, cut, at, sew);

  for (const [front, back] of [
    [fl, bl],
    [fr, br],
  ] as const) {
    if (style.pockets === 'jean') {
      // A jean pocket opens in a curve from the waistband to the side seam.
      const curve = (u: number) => plan.waistY - 0.04 - 0.085 * Math.sqrt(Math.max(0, 1 - (u / 0.54) ** 2));
      const path = Array.from({ length: 15 }, (_, i): Spot => [(i / 14) * 0.53 * last, plan.rowAt(curve((i / 14) * 0.53))]);
      sew(front, path, 0.001);
      sew(
        front,
        path.map(([u, v]): Spot => [u + 0.25, v - 0.5]),
        0.001,
      );
      addPart(
        parts,
        'shell',
        patch(
          s,
          front,
          (a, b) => [a * 0.53 * last, plan.rowAt(curve(a * 0.53) + lerp(0.002, 0.03, b) * (1 - a))],
          14,
          3,
          0.0011,
          { shade: 0.82 },
        ),
      );
    } else {
      const slant: Shape = (a, b) => [
        lerp(0.02, 0.24, b) * last + a * 0.075 * last,
        plan.rowAt(lerp(plan.waistY - 0.2, plan.waistY - 0.045, b)),
      ];
      addPart(parts, 'shell', patch(s, front, slant, 3, 12, 0.0022));
      if (style.topstitch) outline(front, slant, 0.0032, 0.18);
    }
    if (style.pockets === 'cargo') {
      const top = plan.inseam - 0.14;
      const bag: Shape = (a, b) => [lerp(0.02, 0.62, a) * last, plan.rowAt(lerp(top - 0.2, top, b))];
      const lid: Shape = (a, b) => [lerp(0, 0.65, a) * last, plan.rowAt(lerp(top - 0.045, top + 0.02, b))];
      addPart(parts, 'shell', patch(s, front, bag, 12, 14, 0.0042, { puff: 0.009 }));
      outline(front, bag, 0.0064);
      addPart(parts, 'shell', patch(s, front, lid, 12, 5, 0.0125, { puff: 0.002 }));
      outline(front, lid, 0.0142, 0.07);
      for (const k of [0.16, 0.5]) addPart(parts, 'button', button(s, front, k * last, plan.rowAt(top - 0.026), 0.0058, 0.0165));
    }
    if (style.pockets === 'jean') {
      const seat: Shape = (a, b) => {
        const dip = b < 0.12 ? 0.014 * (1 - Math.abs(a - 0.5) * 2) : 0;
        return at(lerp(16.5, 4, a), lerp(plan.waistY - 0.23, plan.waistY - 0.08, b) - dip);
      };
      addPart(parts, 'shell', patch(s, back, seat, 10, 11, 0.0022));
      outline(back, seat, 0.0032);
    } else {
      const welt: Shape = (a, b) => at(lerp(15.5, 3.5, a), plan.waistY - 0.1 + (b - 0.5) * 0.012);
      addPart(parts, 'shell', patch(s, back, welt, 10, 2, 0.0018));
    }
  }
}

function addWaist(parts: Parts, s: Surface, p: Panel, { plan }: CutTrousers, style: TrouserStyle): void {
  const last = plan.half;
  const from = plan.rowAt(plan.waistY - 0.04);
  if (style.elastic) {
    // Gathered channels: a few rows of soft ridges in place of a flat band.
    addPart(
      parts,
      'rib',
      patch(s, p, (a, b) => [a * last, lerp(from, p.nv - 1, b)], last * 2, 6, 0.0028, { puff: 0.002 }),
    );
    return;
  }
  addPart(
    parts,
    'shell',
    patch(s, p, (a, b) => [a * last, lerp(from, p.nv - 1, b)], last, 4, 0.0022),
  );
  for (const v of [from + 0.22, p.nv - 1.22]) addPart(parts, 'stitch', stitches(s, p, spotLine([0, v], [last, v], last), 0.003));
  for (const u of [0.24, 0.74])
    addPart(
      parts,
      'shell',
      patch(s, p, (a, b) => [(u + (a - 0.5) * 0.045) * last, lerp(from - 0.6, p.nv - 1, b)], 2, 6, 0.0056),
    );
}

function addFly(
  parts: Parts,
  s: Surface,
  panel: Panel,
  { plan }: CutTrousers,
  at: (cm: number, y: number) => Spot,
  sew: (panel: Panel, path: Spot[], height?: number) => void,
): void {
  const low = plan.waistY - 0.185;
  const high = plan.waistY - 0.04;
  const width = (b: number) => (b < 0.25 ? 0.4 + b * 2.4 : 1);
  addPart(
    parts,
    'shell',
    patch(s, panel, (a, b) => at(lerp(3.4, 0, a) * width(b), lerp(low, high, b)), 4, 12, 0.0016),
  );
  sew(
    panel,
    Array.from({ length: 16 }, (_, i) => at(3 * width(i / 15), lerp(low + 0.004, high, i / 15))),
    0.0024,
  );
  addPart(parts, 'metal', button(s, panel, ...at(0.9, plan.waistY - 0.019), 0.0082, 0.0058));
}

function addDrawcord(parts: Parts, s: Surface, fronts: readonly Panel[], { plan }: CutTrousers): void {
  for (const p of fronts) {
    const v0 = plan.rowAt(plan.waistY - 0.02);
    const cord = Array.from({ length: 14 }, (_, i) => {
      const k = i / 13;
      const q = s.at(p, plan.half * (0.9 - k * 0.06), v0 - (k * 0.13) / 0.0155);
      return add(q.p, q.n, 0.0068 + 0.0024 * Math.sin(k * 7));
    });
    addPart(parts, 'cord', tube(cord, 0.0027, 1, 8, 0.1));
  }
}

/** A pressed fold: a hair's width of cloth that catches the light. */
function crease(s: Surface, panel: Panel, path: Spot[]) {
  return patch(
    s,
    panel,
    (a, b) => {
      const k = Math.min(path.length - 1, Math.round(b * (path.length - 1)));
      return [path[k]![0] + (a - 0.5) * 0.5, path[k]![1]];
    },
    2,
    path.length - 1,
    0.0003,
    { puff: 0.0021 },
  );
}
