import { lerp, smoothstep, type Vec3 } from '../core/sdf.ts';
import { addPart, type Parts } from '../surface/geo.ts';
import { shoeForm, type ShoeForm } from './form.ts';
import { addLaces } from './laces.ts';
import { centreLine, LENGTH, loft, type Loop } from './last.ts';
import { addSole } from './sole.ts';
import type { ShoeStyle } from './style.ts';
import { addOverlays, addTongue, addUpper } from './upper.ts';

export type { ShoeStyle } from './style.ts';

/**
 * Left shoe. Sole plane at y = 0, centred on the anchor, toe towards +z. The
 * app mirrors it for the right foot, so one file serves the pair.
 */
export function buildShoe(style: ShoeStyle): Parts {
  const parts: Parts = new Map();
  const form = shoeForm(style);
  addSole(parts, form);
  if (style.shape === 'slide') {
    addStrap(parts, form);
    return parts;
  }
  addUpper(parts, form);
  addOverlays(parts, form);
  if (style.shape === 'sneaker' || style.shape === 'runner') addTongue(parts, form);
  if (style.laces) addLaces(parts, form);
  return parts;
}

/** The one padded band of a slide. */
function addStrap(parts: Parts, { soleTop }: ShoeForm): void {
  const across = 26;
  const along = 12;
  const at = (a: number, b: number, inner: boolean): Vec3 => {
    const t = lerp(0.5, 0.8, b);
    const angle = (a * 2 - 1) * Math.PI * 0.5;
    const edge = Math.min(1, 5 * Math.min(b, 1 - b) + 0.35);
    const thick = inner ? 0 : 0.0065 * edge;
    const half = lerp(0.048, 0.051, b) + thick;
    const rise = lerp(0.07, 0.046, smoothstep(0, 1, b)) + thick;
    const z = (t - 0.5) * LENGTH + 0.008 * Math.sin(a * Math.PI);
    return [centreLine(t) + half * Math.sin(angle), soleTop(t) - 0.004 + rise * Math.cos(angle) ** 0.75, z];
  };
  const rows: Loop[] = [];
  for (let j = 0; j <= along; j++) rows.push(Array.from({ length: across + 1 }, (_, i) => at(i / across, j / along, false)));
  for (let j = along; j >= 0; j--) rows.push(Array.from({ length: across + 1 }, (_, i) => at(i / across, j / along, true)));
  rows.push(rows[0]!);
  addPart(
    parts,
    'shell',
    loft(rows, false, (r) => (r > along + 1 ? 0.4 : 1)),
  );
}
