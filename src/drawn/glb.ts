import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Point } from '@/three/garment/attachments';

/**
 * Reads the 3D files that tools/assets writes, without a 3D library. It knows
 * exactly what those files use and nothing else, which keeps it small enough
 * for a slow phone.
 */

export interface Shape {
  position: Float32Array;
  normal: Float32Array | null;
}

/** One part of a model. Everything is in metres. */
export interface Part {
  slot: string;
  index: Uint16Array | Uint32Array;
  position: Float32Array;
  normal: Float32Array;
  /** Baked numbers from 0 to 1: light in the folds, and for the mannequin where its base layer and arms are. */
  color: Float32Array;
  shapes: Readonly<Record<string, Shape>>;
}

export interface Solid {
  parts: Part[];
  /** Where things can be held. */
  anchors: Readonly<Record<string, Point>>;
}

interface Accessor {
  bufferView: number;
  byteOffset?: number;
  componentType: 5120 | 5121 | 5122 | 5123 | 5125 | 5126;
  count: number;
  normalized?: boolean;
  type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4';
}
interface Squeezed {
  byteOffset?: number;
  byteLength: number;
  byteStride: number;
  count: number;
  mode: string;
  filter?: string;
}
interface Gltf {
  accessors: Accessor[];
  bufferViews: { byteStride?: number; byteLength: number; extensions?: { EXT_meshopt_compression?: Squeezed } }[];
  materials: { name: string }[];
  meshes: {
    extras?: { targetNames?: string[] };
    primitives: { attributes: Record<string, number>; indices: number; material: number; targets?: Record<string, number>[] }[];
  }[];
  nodes: { name?: string; mesh?: number; translation?: [number, number, number]; scale?: [number, number, number] }[];
}

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as const;
const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 } as const;
const MOST = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5125: 1, 5126: 1 } as const;
const HEADER = 12;
const JSON_AT = HEADER + 8;

export async function readGlb(file: ArrayBuffer): Promise<Solid> {
  await MeshoptDecoder.ready;
  const head = new DataView(file);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
  const words = head.getUint32(HEADER, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(file, JSON_AT, words))) as Gltf;
  const packed = new Uint8Array(file, JSON_AT + words + 8);

  const views = gltf.bufferViews.map((view) => {
    const squeezed = view.extensions?.EXT_meshopt_compression;
    if (!squeezed) throw new Error('The file is not packed the way tools/assets packs it');
    const { count, byteStride, byteOffset = 0, byteLength, mode, filter } = squeezed;
    const bytes = new Uint8Array(count * byteStride);
    MeshoptDecoder.decodeGltfBuffer(bytes, count, byteStride, packed.subarray(byteOffset, byteOffset + byteLength), mode, filter);
    return new DataView(bytes.buffer);
  });

  /** An accessor as plain numbers, times `unit`. */
  const numbers = (at: number, unit = 1): Float32Array => {
    const { bufferView, byteOffset = 0, componentType, count, normalized, type } = gltf.accessors[at]!;
    const view = views[bufferView]!;
    const width = WIDTH[type];
    const bytes = BYTES[componentType];
    const stride = gltf.bufferViews[bufferView]!.byteStride ?? width * bytes;
    const scale = normalized ? unit / MOST[componentType] : unit;
    const out = new Float32Array(count * width);
    for (let i = 0, k = 0; i < count; i++)
      for (let j = 0; j < width; j++) out[k++] = readAt(view, byteOffset + i * stride + j * bytes, componentType) * scale;
    return out;
  };
  const indices = (at: number): Uint16Array | Uint32Array => {
    const { bufferView, byteOffset = 0, componentType, count } = gltf.accessors[at]!;
    const { buffer } = views[bufferView]!;
    return componentType === 5125 ? new Uint32Array(buffer, byteOffset, count) : new Uint16Array(buffer, byteOffset, count);
  };

  const parts: Part[] = [];
  const anchors: Record<string, Point> = {};
  for (const { name = '', mesh, translation = [0, 0, 0] as const, scale = [1, 1, 1] } of gltf.nodes) {
    if (mesh === undefined) {
      if (name.startsWith('anchor.')) anchors[name.slice(7)] = translation;
      continue;
    }
    const { primitives, extras } = gltf.meshes[mesh]!;
    // Every file has one scale for all three directions.
    const unit = scale[0];
    for (const { attributes, indices: index, material, targets = [] } of primitives) {
      const position = numbers(attributes['POSITION']!, unit);
      for (let i = 0; i < position.length; i++) position[i]! += translation[i % 3]!;
      const shapes = targets.map((target, i) => [
        extras?.targetNames?.[i] ?? String(i),
        {
          position: numbers(target['POSITION']!, unit),
          normal: target['NORMAL'] === undefined ? null : numbers(target['NORMAL']),
        },
      ]);
      parts.push({
        slot: gltf.materials[material]!.name,
        index: indices(index),
        position,
        normal: numbers(attributes['NORMAL']!),
        color: numbers(attributes['COLOR_0']!),
        shapes: Object.fromEntries(shapes) as Record<string, Shape>,
      });
    }
  }
  return { parts, anchors };
}

function readAt(view: DataView, at: number, type: Accessor['componentType']): number {
  switch (type) {
    case 5120:
      return view.getInt8(at);
    case 5121:
      return view.getUint8(at);
    case 5122:
      return view.getInt16(at, true);
    case 5123:
      return view.getUint16(at, true);
    case 5125:
      return view.getUint32(at, true);
    case 5126:
      return view.getFloat32(at, true);
  }
}
