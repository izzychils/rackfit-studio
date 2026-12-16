import { lerp, type Vec3 } from '../core/sdf.ts';
import { addPart, type Parts } from '../surface/geo.ts';
import { tube } from '../surface/trims.ts';
import type { ShoeForm } from './form.ts';
import { centreLine, curve, LENGTH } from './last.ts';

/** Crossed laces, one straight bar at the top, and a metal eyelet at each end. */
export function addLaces(parts: Parts, { style, throatEnd, collarEnd }: ShoeForm): void {
  const high = style.collar > 0.11;
  const bars = style.collar > 0.135 ? 8 : high ? 7 : 6;
  const height = curve([
    [0, 0.068],
    [0.5, 0.083],
    [1, 0.0885],
  ]);
  for (let i = 0; i < bars; i++) {
    const k = i / (bars - 1);
    const t = lerp(throatEnd - 0.045, collarEnd + 0.005, k);
    const y = height(k) + (high ? (style.collar - 0.104) * 0.95 * k ** 1.25 : 0);
    const half = lerp(0.0165, 0.0205, k);
    const z = (t - 0.5) * LENGTH;
    const axis = centreLine(t);
    const top = i === bars - 1;
    const cross = top ? 0 : 0.011;
    for (const dir of top ? [1] : [1, -1]) {
      const path = Array.from({ length: 9 }, (_, j): Vec3 => {
        const a = (j / 8) * 2 - 1;
        const over = dir > 0 ? 0.0012 : 0;
        return [axis + a * half, y + 0.0035 - a * a * 0.0055 + over + cross * 0.25 * a * dir, z - a * dir * cross * 0.8];
      });
      addPart(parts, 'cord', tube(path, 0.00235, 1, 6));
    }
    for (const side of [1, -1]) {
      const eye = Array.from({ length: 9 }, (_, j): Vec3 => {
        const a = (j / 8) * Math.PI * 2;
        return [axis + side * half + Math.cos(a) * 0.0024, y - 0.001 - side * Math.cos(a) * 0.0014, z + Math.sin(a) * 0.003];
      });
      addPart(parts, 'metal', tube(eye, 0.0009, 1, 5));
    }
  }
}
