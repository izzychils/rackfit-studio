import type { Body } from './body.ts';
import { vertexNormals, type Mesh } from './mesh.ts';
import { lerp, smoothstep, type Vec3 } from './sdf.ts';
import type { Parts } from './skin.ts';

interface Row {
  elevation: (around: number) => number;
  out: number;
  shade: number;
}

const AROUND = 96;

/** A rib-knit beanie offset from the head it was made for. Origin: head centre. */
export function buildBeanie(body: Body): Parts {
  const s = body.skeleton.scale;
  const centre: Vec3 = [0, body.skeleton.headTop - 0.1 * s, -0.006];
  const surface = (a: number, elevation: number, out: number): Vec3 => {
    const d: Vec3 = [Math.sin(a) * Math.cos(elevation), Math.sin(elevation), Math.cos(a) * Math.cos(elevation)];
    let r = 0.05;
    for (let i = 0; i < 40; i++) r -= body.sdf(centre[0] + d[0] * r, centre[1] + d[1] * r, centre[2] + d[2] * r) * 0.8;
    return [d[0] * (r + out), d[1] * (r + out), d[2] * (r + out)];
  };
  // Lower at the nape than at the brow.
  const brim = (a: number) => lerp(0.06, -0.42, (1 - Math.cos(a)) / 2);

  const build = (rows: Row[]): Mesh => {
    const cols = AROUND + 1;
    const position: number[] = [];
    const uv: number[] = [];
    const color: number[] = [];
    rows.forEach((row, j) => {
      for (let i = 0; i < cols; i++) {
        const a = (i / AROUND) * Math.PI * 2;
        position.push(...surface(a, row.elevation(a), row.out));
        uv.push((i / AROUND) * 0.56, j * 0.012);
        color.push(row.shade, row.shade, row.shade);
      }
    });
    const index: number[] = [];
    for (let j = 0; j + 1 < rows.length; j++)
      for (let i = 0; i < AROUND; i++) {
        const k = j * cols + i;
        index.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols);
      }
    const pos = new Float32Array(position);
    const idx = new Uint32Array(index);
    const normal = vertexNormals(pos, idx);
    // Close the shading seam where the knit wraps around.
    for (let j = 0; j < rows.length; j++)
      for (let k = 0; k < 3; k++) normal[(j * cols + AROUND) * 3 + k] = normal[j * cols * 3 + k]!;
    return { position: pos, normal, uv: new Float32Array(uv), color: new Float32Array(color), index: idx };
  };

  const top = Math.PI / 2 - 0.02;
  const crown = build(
    Array.from({ length: 20 }, (_, j) => {
      const k = j / 19;
      return {
        elevation: (a: number) => lerp(brim(a) + 0.05, top, k),
        out: 0.008 + 0.012 * smoothstep(0.45, 1, k),
        shade: lerp(0.7, 1, smoothstep(0, 0.3, k)),
      };
    }),
  );
  const fold = 0.58;
  const at = (offset: number, out: number, shade: number): Row => ({ elevation: (a) => brim(a) + offset, out, shade });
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
