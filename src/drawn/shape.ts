import { smoothstep } from '@/lib/math';
import { heldAt } from '@/three/garment/attachments';
import type { Part, Solid } from './glb';
import type { Model } from './types';

/** A part in the shape it has on this body, standing where it belongs in its figure. */
export interface Shaped {
  part: Part;
  model: Model;
  position: Float32Array;
  normal: Float32Array;
  /** How much each point faces the front of its garment, for artwork. */
  facing: Float32Array | null;
  /** A mirrored piece has its triangles the other way round. */
  mirrored: boolean;
}

/** How far cloth takes to draw in as it passes under a hem, above and below it. */
const [BELOW, ABOVE] = [0.13, 0.02];

/** Gives a model its body shape, tucks it under what covers it, and puts it in place. */
export function shape(
  solid: Solid,
  model: Model,
  anchorOf: (path: string, name: string) => readonly [number, number, number],
): Shaped[] {
  const { at, held, shapes, under, coats, print } = model;
  const place = held ? heldAt(anchorOf(held.path, held.attachment.anchor), held.attachment, held.stance) : at.position;
  const [sx, sy, sz] = at.scale;
  const [cos, sin] = [Math.cos(at.yaw), Math.sin(at.yaw)];
  const wanted = Object.entries(shapes).filter(([, amount]) => amount !== 0);

  return solid.parts.flatMap((part) => {
    if (!coats[part.slot]) return [];
    const position = part.position.slice();
    const normal = part.normal.slice();
    for (const [name, amount] of wanted) {
      // Trousers have no shoulder shape, and that is fine. Nothing to move.
      const moved = part.shapes[name];
      if (!moved) continue;
      for (let i = 0; i < position.length; i++) position[i]! += moved.position[i]! * amount;
      if (moved.normal) for (let i = 0; i < normal.length; i++) normal[i]! += moved.normal[i]! * amount;
    }
    const facing = print === undefined ? null : new Float32Array(position.length / 3);
    for (let i = 0; i < position.length; i += 3) {
      let x = position[i]!;
      const y = position[i + 1]!;
      let z = position[i + 2]!;
      if (under?.hem !== undefined) {
        const inside = smoothstep(under.hem - BELOW, under.hem + ABOVE, part.position[i + 1]!);
        const width = 1 + ((under.narrow ?? 1) - 1) * inside;
        x *= width;
        z *= width;
      }
      const [px, pz] = [x * sx, z * sz];
      position[i] = px * cos + pz * sin + place[0];
      position[i + 1] = y * sy + place[1];
      position[i + 2] = pz * cos - px * sin + place[2];

      const nx = normal[i]! / sx;
      const ny = normal[i + 1]! / sy;
      const nz = normal[i + 2]! / sz;
      const length = Math.hypot(nx, ny, nz) || 1;
      if (facing) facing[i / 3] = nz / length;
      normal[i] = (nx * cos + nz * sin) / length;
      normal[i + 1] = ny / length;
      normal[i + 2] = (nz * cos - nx * sin) / length;
    }
    return [{ part, model, position, normal, facing, mirrored: sx * sy * sz < 0 }];
  });
}
