import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

/** The CC0 human base mesh. See ../data/README.md for its source and licence. */

export interface Bone {
  name: string;
  parent: string | null;
  /** Vertices whose average is the joint. */
  head: number[];
  tail: number[];
}

export interface Anatomy {
  bodyVertices: number;
  position: Float32Array;
  /** Quads, four indices each. */
  face: Uint16Array;
  bones: Bone[];
  weightStart: Uint32Array;
  weightBone: Uint8Array;
  weight: Float32Array;
  /** Adds `amount` of a named shape to `out`, in place. */
  addShape: (out: Float64Array, name: string, amount: number) => void;
}

const TYPES = { Uint8Array, Uint16Array, Uint32Array, Int16Array, Float32Array } as const;

interface Header {
  bodyVertices: number;
  bones: Bone[];
  shapes: { name: string; start: number; count: number; scale: number }[];
  arrays: { name: string; type: keyof typeof TYPES; length: number }[];
}

let loaded: Anatomy | undefined;

export function anatomy(): Anatomy {
  if (loaded) return loaded;
  const bytes = gunzipSync(readFileSync(join(import.meta.dirname, '../data/anatomy.bin.gz')));
  const length = bytes.readUInt32LE(0);
  const head = JSON.parse(bytes.subarray(4, 4 + length).toString()) as Header;
  let offset = 4 + length;
  const arrays = new Map<string, InstanceType<(typeof TYPES)[keyof typeof TYPES]>>();
  for (const { name, type, length: count } of head.arrays) {
    const size = count * TYPES[type].BYTES_PER_ELEMENT;
    arrays.set(name, new TYPES[type](Uint8Array.from(bytes.subarray(offset, offset + size)).buffer));
    offset += size;
  }
  const index = arrays.get('shapeIndex') as Uint16Array;
  const delta = arrays.get('shapeDelta') as Int16Array;
  const shapes = new Map(head.shapes.map((s) => [s.name, s]));

  loaded = {
    bodyVertices: head.bodyVertices,
    position: arrays.get('position') as Float32Array,
    face: arrays.get('face') as Uint16Array,
    bones: head.bones,
    weightStart: arrays.get('weightStart') as Uint32Array,
    weightBone: arrays.get('weightBone') as Uint8Array,
    weight: arrays.get('weight') as Float32Array,
    addShape: (out, name, amount) => {
      const shape = shapes.get(name);
      if (!shape) throw new Error(`The anatomy data has no shape called ${name}`);
      for (let i = shape.start; i < shape.start + shape.count; i++)
        for (let k = 0; k < 3; k++) out[index[i]! * 3 + k]! += delta[i * 3 + k]! * shape.scale * amount;
    },
  };
  return loaded;
}

/** Average of a joint's marker vertices. */
export function jointOf(position: ArrayLike<number>, vertices: readonly number[]): [number, number, number] {
  const p: [number, number, number] = [0, 0, 0];
  for (const v of vertices) for (let k = 0; k < 3; k++) p[k]! += position[v * 3 + k]! / vertices.length;
  return p;
}
