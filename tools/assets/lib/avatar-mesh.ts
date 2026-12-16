import { MORPHS, PRESETS, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { BODY_BOUNDS, makeBody, restDims, type Body } from './body.ts';
import type { Anchor } from './glb.ts';
import { project, sdfNormals, simplify, subtract, surfaceNets, type Mesh } from './mesh.ts';
import { clamp, smoothstep } from './sdf.ts';

/** How far covered skin is drawn in under clothing, in metres. */
const TUCK = 0.017;

function regions(body: Body, position: Float32Array) {
  const n = position.length / 3;
  const color = new Float32Array(n * 3);
  const tuckTop = new Float32Array(n);
  const tuckBottom = new Float32Array(n);
  const sk = body.skeleton;
  const [shoulder] = body.arm.points;
  const wrist = body.arm.points[4]!;
  for (let i = 0; i < n; i++) {
    const x = Math.abs(position[i * 3]!);
    const y = position[i * 3 + 1]!;
    const z = position[i * 3 + 2]!;
    const armT = clamp(
      ((x - shoulder![0]) * (wrist[0] - shoulder![0]) + (y - shoulder![1]) * (wrist[1] - shoulder![1])) /
        ((wrist[0] - shoulder![0]) ** 2 + (wrist[1] - shoulder![1]) ** 2),
      0,
      1.5,
    );
    const onArm = x > 0.2 && y < sk.y.shoulder && y > 0.62;
    // Base layer: a fitted tank and shorts, so the avatar is never undressed.
    // Stored as a distance to the edge, not yes or no. The shader then draws a
    // clean line between vertices instead of a ragged one along them.
    const armhole = shoulder![0] - 0.012 + 0.2 * clamp(sk.y.shoulder - y, 0, 0.5);
    const neckline = sk.y.neck - (z > -0.015 ? 0.062 : 0.03) + 0.42 * Math.max(0, x - 0.03);
    const inside = Math.min(y - (sk.y.crotch - 0.15), neckline - y, armhole - x);
    const layer = clamp(0.5 + inside / 0.08, 0, 1);
    color[i * 3] = layer;
    color[i * 3 + 1] = 1;
    color[i * 3 + 2] = 1;
    const sleeve = onArm ? 1 - smoothstep(0.8, 0.95, armT) : 1;
    tuckTop[i] =
      y > sk.y.hip - 0.02 && y < sk.y.neck + 0.035
        ? sleeve * smoothstep(sk.y.hip - 0.02, sk.y.hip + 0.06, y) * (1 - smoothstep(sk.y.neck - 0.01, sk.y.neck + 0.035, y))
        : 0;
    tuckBottom[i] =
      y < sk.y.waist && !(onArm && x > 0.24) ? smoothstep(0.1, 0.2, y) * (1 - smoothstep(sk.y.waist - 0.06, sk.y.waist, y)) : 0;
  }
  return { color, tuckTop, tuckBottom };
}

export async function buildAvatar(presetId: PresetId, triangles = 15000): Promise<{ mesh: Mesh; anchors: Anchor[] }> {
  const rest = makeBody(presetId, restDims(presetId));
  const dense = surfaceNets(rest.sdf, BODY_BOUNDS, 0.0065);
  project(dense.position, rest.sdf, 3);
  const { position, index } = await simplify(dense, triangles, 0.004);
  const normal = sdfNormals(position, rest.sdf);
  const { color, tuckTop, tuckBottom } = regions(rest, position);

  const targets = MORPHS.map((name) => {
    const full = makeBody(presetId, { ...restDims(presetId), [name]: PRESETS[presetId].range[name][1] });
    const moved = position.slice();
    if (name === 'shoulder') for (let i = 0; i < moved.length; i += 3) moved[i] = full.warp(moved[i]!, moved[i + 1]!);
    else project(moved, full.sdf, 14);
    return { name: name as string, position: subtract(moved, position), normal: subtract(sdfNormals(moved, full.sdf), normal) };
  });
  for (const [name, weight] of [
    ['tuckTop', tuckTop],
    ['tuckBottom', tuckBottom],
  ] as const) {
    const delta = new Float32Array(position.length);
    for (let i = 0; i < delta.length; i++) delta[i] = -normal[i]! * TUCK * weight[(i / 3) | 0]!;
    targets.push({ name, position: delta, normal: new Float32Array(position.length) });
  }

  const s = rest.skeleton.scale;
  // Feet flatten and draw back towards the heel inside footwear.
  const tuckFoot = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) {
    const w = 1 - smoothstep(0.07 * s, 0.125 * s, position[i + 1]!);
    if (w === 0) continue;
    tuckFoot[i] = (Math.sign(position[i]!) * 0.106 - position[i]!) * 0.4 * w;
    tuckFoot[i + 1] = (0.01 - position[i + 1]!) * 0.6 * w;
    tuckFoot[i + 2] = (-0.02 * s - position[i + 2]!) * 0.74 * w;
  }
  targets.push({ name: 'tuckFoot', position: tuckFoot, normal: new Float32Array(position.length) });

  const anchors: Anchor[] = [
    { name: 'foot.L', position: [0.108, 0, 0.055 * s] },
    { name: 'foot.R', position: [-0.108, 0, 0.055 * s] },
    { name: 'head', position: [0, rest.skeleton.headTop - 0.1 * s, -0.006] },
    { name: 'neck', position: [0, rest.skeleton.y.neck, -0.018] },
    { name: 'fit.shoulder', position: [0, rest.skeleton.y.shoulder, 0] },
    { name: 'fit.chest', position: [0, rest.skeleton.y.chest, 0] },
    { name: 'fit.waist', position: [0, rest.skeleton.y.waist, 0] },
    { name: 'fit.hip', position: [0, rest.skeleton.y.hip, 0] },
    { name: 'fit.thigh', position: [0.1, rest.skeleton.y.crotch - 0.06, 0] },
    { name: 'fit.inseam', position: [0.1, 0.3 * s, 0] },
  ];
  return { mesh: { position, normal, color, index, targets }, anchors };
}
