/**
 * Cuts the parts RackFit needs out of the MakeHuman data. Run once, by hand.
 * See README.md in this folder for the source and its licence.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

const BODY_VERTICES = 13380;

const SHAPES = [
  ...['caucasian', 'african', 'asian'].flatMap((e) => ['male', 'female'].map((g) => `macrodetails/${e}-${g}-young`)),
  ...['male', 'female'].flatMap((g) =>
    ['averagemuscle', 'maxmuscle'].flatMap((m) => [
      ...['minweight', 'averageweight', 'maxweight'].map((w) => `macrodetails/universal-${g}-young-${m}-${w}`),
      `macrodetails/proportions/${g}-young-${m}-averageweight-idealproportions`,
    ]),
  ),
  'breast/female-young-averagemuscle-averageweight-averagecup-maxfirmness',
  'breast/female-young-averagemuscle-averageweight-maxcup-maxfirmness',
  'breast/female-young-averagemuscle-averageweight-mincup-maxfirmness',
  'torso/torso-muscle-pectoral-incr',
  'torso/torso-muscle-dorsi-incr',
  'torso/torso-vshape-incr',
  'stomach/stomach-tone-incr',
  'buttocks/buttocks-volume-incr',
  'armslegs/l-upperarm-shoulder-muscle-incr',
  'armslegs/r-upperarm-shoulder-muscle-incr',
];

interface Pack {
  meta: Record<string, unknown>;
  arrays: Record<string, Uint8Array | Uint16Array | Uint32Array | Float32Array>;
}

const TYPES = { Uint8Array, Uint16Array, Uint32Array, Float32Array } as const;

function readPack(path: string): Pack {
  const bytes = gunzipSync(readFileSync(path));
  const length = bytes.readUInt32LE(4);
  const head = JSON.parse(bytes.subarray(8, 8 + length).toString()) as {
    meta: Pack['meta'];
    arrays: { name: string; type: keyof typeof TYPES; offset: number; length: number }[];
  };
  const size = (a: (typeof head.arrays)[number]) => a.length * TYPES[a.type].BYTES_PER_ELEMENT;
  const start = 8 + length;
  const arrays: Pack['arrays'] = {};
  for (const a of head.arrays) {
    const copy = Uint8Array.from(bytes.subarray(start + a.offset, start + a.offset + size(a)));
    arrays[a.name] = new TYPES[a.type](copy.buffer);
  }
  return { meta: head.meta, arrays };
}

const source = process.argv[2];
if (!source) throw new Error('usage: extract.ts <folder with base.pack and targets.pack>');
const base = readPack(join(source, 'base.pack'));
const targets = readPack(join(source, 'targets.pack'));

// Joints are the centres of small helper cubes, so those corners come along.
const joints = base.meta['joints'] as Record<string, number[]>;
const bones = base.meta['bones'] as { name: string; parent: string | null; head: string; tail: string }[];
const extra = [...new Set(Object.values(joints).flat())].filter((v) => v >= BODY_VERTICES).sort((a, b) => a - b);
const remap = new Map(extra.map((v, i) => [v, BODY_VERTICES + i]));
const at = (v: number) => (v < BODY_VERTICES ? v : remap.get(v));

const total = BODY_VERTICES + extra.length;
const sourcePositions = base.arrays['positions'] as Float32Array;
const position = new Float32Array(total * 3);
for (let v = 0; v < BODY_VERTICES; v++) position.set(sourcePositions.subarray(v * 3, v * 3 + 3), v * 3);
extra.forEach((v, i) => position.set(sourcePositions.subarray(v * 3, v * 3 + 3), (BODY_VERTICES + i) * 3));

const shapes: { name: string; start: number; count: number; scale: number }[] = [];
const index: number[] = [];
const delta: number[] = [];
const list = targets.meta['targets'] as Record<string, [start: number, count: number, scale: number]>;
const { idx, xlo, xhi, ylo, yhi, zlo, zhi } = targets.arrays as Record<string, Uint8Array>;
const int16 = (lo: number, hi: number) => ((lo | (hi << 8)) << 16) >> 16;
for (const name of SHAPES) {
  const entry = list[name];
  if (!entry) throw new Error(`No target called ${name}`);
  const [from, count, scale] = entry;
  const start = index.length;
  // Everything is stored as a step from the entry before, so it all adds up.
  let vertex = 0;
  const at3 = [0, 0, 0];
  for (let i = from; i < from + count; i++) {
    vertex += idx![i]!;
    const step = [int16(xlo![i]!, xhi![i]!), int16(ylo![i]!, yhi![i]!), int16(zlo![i]!, zhi![i]!)];
    for (let k = 0; k < 3; k++) at3[k] = ((at3[k]! + step[k]!) << 16) >> 16;
    const v = at(vertex);
    if (v === undefined) continue;
    index.push(v);
    delta.push(at3[0]!, at3[1]!, at3[2]!);
  }
  shapes.push({ name, start, count: index.length - start, scale });
}

const faces = (base.arrays['faceVerts'] as Uint32Array).filter(() => true);
const offsets = base.arrays['wOff'] as Uint32Array;
const weightCount = offsets[BODY_VERTICES]!;

const arrays = {
  position,
  face: Uint16Array.from(faces),
  region: Uint8Array.from((base.arrays['regions'] as Uint8Array).subarray(0, BODY_VERTICES)),
  weightStart: Uint32Array.from(offsets.subarray(0, BODY_VERTICES + 1)),
  weightBone: Uint8Array.from((base.arrays['wBone'] as Uint8Array).subarray(0, weightCount)),
  weight: Float32Array.from((base.arrays['wVal'] as Float32Array).subarray(0, weightCount)),
  shapeIndex: Uint16Array.from(index),
  shapeDelta: Int16Array.from(delta),
};
const head = {
  bodyVertices: BODY_VERTICES,
  bones: bones.map((b) => ({
    name: b.name,
    parent: b.parent,
    head: joints[b.head]!.map(at),
    tail: joints[b.tail]!.map(at),
  })),
  shapes,
  arrays: Object.entries(arrays).map(([name, a]) => ({ name, type: a.constructor.name, length: a.length })),
};
const json = Buffer.from(JSON.stringify(head));
const length = Buffer.alloc(4);
length.writeUInt32LE(json.length);
const out = gzipSync(
  Buffer.concat([length, json, ...Object.values(arrays).map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))]),
  { level: 9 },
);
const path = resolve(import.meta.dirname, 'anatomy.bin.gz');
writeFileSync(path, out);
console.log(`${path}: ${(out.length / 1024).toFixed(0)} kB, ${shapes.length} shapes, ${total} vertices`);
