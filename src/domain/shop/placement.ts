/**
 * Where artwork sits on a piece. Positions are shares of the printable area,
 * with 0,0 at its top left, so a design keeps its place on every size.
 */
export interface PrintArea {
  widthCm: number;
  heightCm: number;
}

export interface Mark {
  kind: 'text' | 'stamp' | 'picture';
  /** Centre of the mark, 0 to 1 across and down. */
  x: number;
  y: number;
  /** Size of the unturned mark, as a share of the area. */
  width: number;
  height: number;
  /** Degrees clockwise. */
  angle: number;
  /** 0 is at the back. */
  layer: number;
}

/** A hair of rounding is not a mistake. */
const SLACK = 0.004;

/** The box a turned mark takes up, as shares of the area. */
export function boundsOf(mark: Mark, area: PrintArea): { left: number; top: number; right: number; bottom: number } {
  const turn = (mark.angle * Math.PI) / 180;
  const [w, h] = [mark.width * area.widthCm, mark.height * area.heightCm];
  const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const halfWide = (w * c + h * s) / 2 / area.widthCm;
  const halfHigh = (w * s + h * c) / 2 / area.heightCm;
  return { left: mark.x - halfWide, right: mark.x + halfWide, top: mark.y - halfHigh, bottom: mark.y + halfHigh };
}

export function isInside(mark: Mark, area: PrintArea): boolean {
  const b = boundsOf(mark, area);
  return b.left >= -SLACK && b.top >= -SLACK && b.right <= 1 + SLACK && b.bottom <= 1 + SLACK;
}

export const GRID = 0.1;
/** How close, as a share of the area, before a mark jumps to a line. */
export const SNAP = 0.022;

/** The nearest grid line or centre line, if one is close enough. */
export function snapTo(value: number, reach = SNAP): number {
  if (Math.abs(value - 0.5) <= reach) return 0.5;
  const line = Math.round(value / GRID) * GRID;
  return Math.abs(value - line) <= reach ? Number(line.toFixed(4)) : value;
}

export type Align = 'left' | 'center' | 'right';

/** Where the centre of a mark goes when it is pushed to one side of the area. */
export function alignedX(mark: Mark, area: PrintArea, to: Align): number {
  const b = boundsOf(mark, area);
  const half = (b.right - b.left) / 2;
  return to === 'center' ? 0.5 : to === 'left' ? half : 1 - half;
}

/** Below this, a printed picture looks soft. 150 dots per inch is the usual floor for fabric. */
export const GOOD_DPI = 150;

export const dpiOf = (pixels: number, share: number, areaCm: number): number => Math.round(pixels / ((share * areaCm) / 2.54));
