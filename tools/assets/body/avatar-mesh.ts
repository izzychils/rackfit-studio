import { MORPHS, PRESETS, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { bindToSurface } from '../core/closest.ts';
import type { Anchor } from '../core/glb.ts';
import { project, simplify, subtract, surfaceNets, type Mesh } from '../core/mesh.ts';
import { clamp, gradient, smoothstep } from '../core/sdf.ts';
import { BODY_BOUNDS, makeBody, restDims, type Body } from './index.ts';

/** How far covered skin is drawn in under clothing, in metres. */
const TUCK = 0.013;

/**
 * Vertex red is the fitted base layer, stored as a distance to its edge. The
 * shader then draws a clean line between vertices, not a ragged one along them.
 * Vertex blue is 1 on the arms, so hips can be hidden without losing a hand.
 */
function regions(body: Body, position: Float32Array, arm: Float32Array) {
  const n = position.length / 3;
  const color = new Float32Array(n * 3).fill(1);
  const tuckTop = new Float32Array(n);
  const tuckBottom = new Float32Array(n);
  const { y } = body.skeleton;
  const woman = body.presetId === 'woman';
  const [shoulder, , wrist] = body.armLine.points;
  for (let i = 0; i < n; i++) {
    const x = Math.abs(position[i * 3]!);
    const h = position[i * 3 + 1]!;
    const z = position[i * 3 + 2]!;
    const along = clamp((shoulder![1] - h) / (shoulder![1] - wrist![1]), 0, 1.5);
    const shorts = Math.min(h - (y.crotch - 0.1), y.waist - 0.055 - h);
    const neckline = y.chest + (z > 0 ? 0.065 : 0.075) + 0.75 * Math.max(0, x - 0.075) - h;
    const top = woman ? Math.min(h - (y.chest - 0.125), neckline, shoulder![0] - 0.02 - x + 0.16 * (y.shoulder - h)) : -1;
    const inside = arm[i]! > 0.5 ? -1 : Math.max(shorts, top);
    color[i * 3] = clamp(0.5 + inside / 0.08, 0, 1);
    color[i * 3 + 2] = arm[i]!;

    const sleeve = 1 - arm[i]! * smoothstep(0.8, 0.95, along);
    tuckTop[i] =
      h > y.hip - 0.02 || arm[i]! > 0.5
        ? sleeve *
          (arm[i]! > 0.5 ? 1 : smoothstep(y.hip - 0.02, y.hip + 0.06, h)) *
          (1 - smoothstep(y.neck - 0.012, y.neck + 0.022, h))
        : 0;
    tuckBottom[i] = arm[i]! < 0.5 ? smoothstep(0.11, 0.2, h) * (1 - smoothstep(y.waist - 0.1, y.waist - 0.04, h)) : 0;
  }
  return { color, tuckTop, tuckBottom };
}

/** Feet flatten and draw back towards the heel inside footwear. */
function footTuck(position: Float32Array, scale: number, footX: number): Float32Array {
  const out = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) {
    const w = 1 - smoothstep(0.07 * scale, 0.125 * scale, position[i + 1]!);
    if (w === 0) continue;
    out[i] = (Math.sign(position[i]!) * footX - position[i]!) * 0.42 * w;
    out[i + 1] = (0.01 - position[i + 1]!) * 0.6 * w;
    out[i + 2] = (-0.02 * scale - position[i + 2]!) * 0.72 * w;
  }
  return out;
}

/** Where the sole of one foot sits, read off the mesh. */
function footAnchor(body: Body): { x: number; z: number } {
  const p = body.position;
  const box = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    if (p[i]! < 0 || p[i + 1]! > 0.03) continue;
    box[0] = Math.min(box[0]!, p[i]!);
    box[1] = Math.max(box[1]!, p[i]!);
    box[2] = Math.min(box[2]!, p[i + 2]!);
    box[3] = Math.max(box[3]!, p[i + 2]!);
  }
  return { x: (box[0]! + box[1]!) / 2, z: (box[2]! + box[3]!) / 2 };
}

export async function buildAvatar(presetId: PresetId, triangles = 22000): Promise<{ mesh: Mesh; anchors: Anchor[] }> {
  const rest = makeBody(presetId, restDims(presetId));
  const field = rest.field(0.005);
  const sdf = (x: number, y: number, z: number) => field.sample(x, y, z);

  // One closed skin, without the folds the source has inside the head.
  const dense = surfaceNets(sdf, BODY_BOUNDS, 0.005);
  project(dense.position, sdf, 3);
  const { position, index } = await simplify(dense, triangles, 0.0025);
  const bound = bindToSurface(position, rest.position, rest.index);
  const arm = bound.sample(rest.arm, 1);

  // Skin takes the source's smooth normals. The head keeps its own, because the
  // source still has folded skin lying flat inside it.
  const headFrom = rest.skeleton.headTop - 0.27;
  const shade = (body: Body, p: Float32Array): Float32Array => {
    const smooth = bound.sample(body.normal, 3);
    const out = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      const head = smoothstep(headFrom, headFrom + 0.04, position[i + 1]!) * (1 - arm[i / 3]!);
      const g = head > 0 ? gradient(sdf, position[i]!, position[i + 1]!, position[i + 2]!, 0.006) : [0, 0, 0];
      const n = [0, 1, 2].map((k) => smooth[i + k]! * (1 - head) + g[k]! * head);
      const l = Math.hypot(...n) || 1;
      for (let k = 0; k < 3; k++) out[i + k] = n[k]! / l;
    }
    return out;
  };
  const normal = shade(rest, position);
  const { color, tuckTop, tuckBottom } = regions(rest, position, arm);
  const still = bound.sample(rest.position, 3);

  const targets = MORPHS.map((name) => {
    const full = makeBody(presetId, { ...restDims(presetId), [name]: PRESETS[presetId].range[name][1] });
    const moved = subtract(bound.sample(full.position, 3), still);
    return { name: name as string, position: moved, normal: subtract(shade(full, position), normal) };
  });
  for (const [name, weight] of [
    ['tuckTop', tuckTop],
    ['tuckBottom', tuckBottom],
  ] as const) {
    const delta = new Float32Array(position.length);
    for (let i = 0; i < delta.length; i++) delta[i] = -normal[i]! * TUCK * weight[(i / 3) | 0]!;
    targets.push({ name, position: delta, normal: new Float32Array(position.length) });
  }
  const foot = footAnchor(rest);
  const { scale, y } = rest.skeleton;
  targets.push({ name: 'tuckFoot', position: footTuck(position, scale, foot.x), normal: new Float32Array(position.length) });

  const hand = rest.armLine.points[3]!;
  const anchors: Anchor[] = [
    { name: 'foot.L', position: [foot.x, 0, foot.z] },
    { name: 'foot.R', position: [-foot.x, 0, foot.z] },
    { name: 'hand.L', position: hand },
    { name: 'hand.R', position: [-hand[0], hand[1], hand[2]] },
    { name: 'head', position: rest.headCentre },
    { name: 'neck', position: [0, y.neck, 0] },
    { name: 'fit.shoulder', position: [0, y.shoulder, 0] },
    { name: 'fit.chest', position: [0, y.chest, 0] },
    { name: 'fit.waist', position: [0, y.waist, 0] },
    { name: 'fit.hip', position: [0, y.hip, 0] },
    { name: 'fit.thigh', position: [0.1, y.crotch - 0.06, 0] },
    { name: 'fit.inseam', position: [0.1, 0.3 * scale, 0] },
  ];
  return { mesh: { position, normal, color, index, targets }, anchors };
}
