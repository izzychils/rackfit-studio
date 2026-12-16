import type { Body } from '../body/index.ts';
import type { Bounds, Vec3 } from '../core/sdf.ts';

/** Points on and above the head, by direction from its centre. */
export type HeadForm = (around: number, elevation: number, out: number) => Vec3;

export function headForm(body: Body): HeadForm {
  const [cx, cy, cz] = body.headCentre;
  const bounds: Bounds = { min: [-0.14, cy - 0.16, cz - 0.17], max: [0.14, cy + 0.15, cz + 0.17] };
  const field = body.field(0.0045, bounds);
  return (around, elevation, out) => {
    const d: Vec3 = [Math.sin(around) * Math.cos(elevation), Math.sin(elevation), Math.cos(around) * Math.cos(elevation)];
    let r = 0.05;
    for (let i = 0; i < 40; i++) r -= field.sample(cx + d[0] * r, cy + d[1] * r, cz + d[2] * r) * 0.8;
    return [d[0] * (r + out), d[1] * (r + out), d[2] * (r + out)];
  };
}
