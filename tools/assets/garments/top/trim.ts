import { lerp } from '../../core/sdf.ts';
import { add, addPart, type Parts } from '../../surface/geo.ts';
import type { Surface } from '../../surface/surface.ts';
import { button, panelEdge, patch, spotLine, stitches, tube, turnedEdge, type Spot } from '../../surface/trims.ts';
import type { CutTop } from './cut.ts';
import { addPockets } from './pockets.ts';
import type { TopStyle } from './style.ts';

/** Shared by everything placed on a front, in real centimetres. */
export interface Tools {
  centre: number;
  topRow: number;
  /** Width of one grid cell at centre front, in cm. */
  cellCm: number;
  /** Centimetres from centre front, and metres up from the hem, to panel coordinates. */
  at: (xCm: number, y: number) => Spot;
}

/** Adds hems, closures and pockets to a settled top. */
export function trimTop(parts: Parts, s: Surface, cut: CutTop, style: TopStyle): void {
  const { front, plan } = cut;
  const centre = plan.half;
  const tools: Tools = {
    centre,
    topRow: front.nv - 1,
    cellCm: (plan.halfWidthAt(plan.length * 0.6) / centre) * 100,
    at: (xCm, y) => [centre + (xCm / 100 / plan.halfWidthAt(y)) * centre, plan.rowAt(y)],
  };
  addHems(parts, s, cut, style);
  if (style.closure === 'zip' || style.closure === 'half-zip') addZip(parts, s, cut, style, tools);
  if (style.closure === 'buttons' || style.closure === 'placket') addPlacket(parts, s, cut, style, tools);
  addPockets(parts, s, cut, style, tools);
  if (style.neckline === 'hood') addDrawcord(parts, s, cut, tools);
}

function addHems(parts: Parts, s: Surface, { front, back, sleeves, plan }: CutTop, style: TopStyle): void {
  const t = plan.thickness;
  for (const p of [front, back]) {
    addPart(parts, plan.ribRows > 0 ? 'rib' : 'shell', turnedEdge(s, p, ...panelEdge(p, 'bottom'), t + 0.0035));
    if (sleeves.length === 0)
      for (const side of ['left', 'right'] as const)
        addPart(
          parts,
          style.ribNeck > 0 && !style.quilt ? 'rib' : 'shell',
          turnedEdge(s, p, ...panelEdge(p, side, plan.armpitRow), t + 0.003),
        );
    if (plan.ribRows === 0) {
      const row = plan.rowAt(0.022);
      addPart(parts, 'stitch', stitches(s, p, spotLine([0, row], [p.nu - 1, row], p.nu - 1)));
    }
  }
  for (const p of sleeves) {
    const slot = style.ribCuff > 0 ? 'rib' : style.contrastSleeves ? 'sleeve' : 'shell';
    addPart(parts, slot, turnedEdge(s, p, ...panelEdge(p, 'end'), t + 0.003));
    if (style.ribCuff === 0)
      addPart(parts, 'stitch', stitches(s, p, spotLine([p.nu - 2.6, 0], [p.nu - 2.6, p.nv - 1], p.nv - 1)));
  }
}

/** A strip down centre front. It runs past the armhole, where rows are no longer level. */
const strip =
  ({ centre, cellCm }: Tools, widthCm: number, from: number, to: number) =>
  (a: number, b: number): Spot => [centre + lerp(-widthCm / 2, widthCm / 2, a) / cellCm, lerp(from, to, b)];

function addZip(parts: Parts, s: Surface, { front, plan }: CutTop, style: TopStyle, tools: Tools): void {
  const { centre, topRow, cellCm } = tools;
  const from = style.closure === 'zip' ? 0 : topRow * 0.62;
  const rows = Math.round(topRow - from);
  const length = (rows * cellCm) / 100;
  const raise = plan.thickness * 0.25;
  addPart(parts, 'trim', patch(s, front, strip(tools, 2.3, from, topRow), 4, rows, 0.0016 + raise));
  addPart(
    parts,
    'zip',
    patch(s, front, strip(tools, 0.68, from, topRow), 3, rows * 2, 0.0032 + raise, {
      uv: (a, b) => [(a - 0.5) * 0.0068, b * length],
    }),
  );
  // Slider and its pull.
  addPart(
    parts,
    'metal',
    patch(s, front, strip(tools, 0.95, topRow - 1.5, topRow - 0.3), 3, 4, 0.0058 + raise, { puff: 0.0012 }),
  );
  const hook = s.at(front, centre, topRow - 1.4);
  const pull = Array.from({ length: 6 }, (_, i) => add(add(hook.p, hook.n, 0.0078 + raise), [0, -1, 0], i * 0.0046));
  addPart(parts, 'metal', tube(pull, 0.0018, 1, 6, hook.free));
  if (!style.topstitch) return;
  for (const side of [-1, 1]) {
    const u = centre + (side * 1.75) / cellCm;
    addPart(parts, 'stitch', stitches(s, front, spotLine([u, from], [u, topRow], rows)));
  }
}

function addPlacket(parts: Parts, s: Surface, { front, plan }: CutTop, style: TopStyle, tools: Tools): void {
  const { centre, topRow, cellCm } = tools;
  const whole = style.closure === 'buttons';
  // A ribbed hem runs unbroken, so the placket starts above it.
  const from = whole ? plan.ribRows : plan.rowAt(plan.length - 0.23);
  const rows = Math.round(topRow - from);
  addPart(parts, 'shell', patch(s, front, strip(tools, 3.3, from, topRow), 4, rows, 0.0022));
  for (const side of [-1, 1]) {
    const u = centre + (side * 1.36) / cellCm;
    addPart(parts, 'stitch', stitches(s, front, spotLine([u, from + 0.4], [u, topRow], rows), 0.0027));
  }
  const count = whole ? 7 : 3;
  const low = whole ? plan.rowAt(Math.max(0.1, plan.ribHem + 0.03)) : from + 2;
  for (let k = 0; k < count; k++)
    addPart(parts, 'button', button(s, front, centre, lerp(low, topRow - 1, k / (count - 1)), 0.0058, 0.0054));
}

function addDrawcord(parts: Parts, s: Surface, { front }: CutTop, { centre, topRow, cellCm }: Tools): void {
  for (const side of [-1, 1]) {
    const root = s.at(front, centre + (side * 3) / cellCm, topRow - 1);
    const cord = Array.from({ length: 16 }, (_, i) => {
      const k = i / 15;
      const q = s.at(front, centre + (side * (3 - k * 0.8)) / cellCm, topRow - 1 - (k * 17) / cellCm);
      return add(q.p, q.n, 0.0062 + 0.0026 * Math.sin(k * 8 + side));
    });
    addPart(parts, 'cord', tube(cord, 0.0027, 1, 8, root.free));
    addPart(parts, 'metal', button(s, front, centre + (side * 3) / cellCm, topRow - 0.9, 0.0055, 0.0034));
    const tip = cord[cord.length - 1]!;
    const end = [0, 0.009, 0.018].map((d) => add(tip, [0, -1, 0], d));
    addPart(parts, 'metal', tube(end, 0.0033, 1, 8, root.free));
  }
}
