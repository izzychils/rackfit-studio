import { Document, NodeIO, type Accessor } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import type { Mesh } from './mesh.ts';

export interface Part {
  /** Also the material slot: the app picks a shader by this name. */
  name: string;
  mesh: Mesh;
}

export interface Anchor {
  name: string;
  position: readonly [number, number, number];
  rotation?: readonly [number, number, number, number];
}

/** Writes a quantised, meshopt-compressed GLB. Materials are placeholders. */
export async function writeGlb(path: string, parts: Part[], anchors: Anchor[], extras: Record<string, unknown>): Promise<number> {
  const doc = new Document();
  doc.getRoot().getAsset().generator = 'rackfit tools/assets';
  const buffer = doc.createBuffer();
  const scene = doc.createScene('scene').setExtras(extras);
  const accessor = (array: Float32Array | Uint32Array, type: 'SCALAR' | 'VEC2' | 'VEC3'): Accessor =>
    doc
      .createAccessor()
      .setType(type)
      .setArray(array as Float32Array<ArrayBuffer>)
      .setBuffer(buffer);

  for (const { name, mesh } of parts) {
    const prim = doc
      .createPrimitive()
      .setIndices(accessor(mesh.index, 'SCALAR'))
      .setAttribute('POSITION', accessor(mesh.position, 'VEC3'))
      .setAttribute('NORMAL', accessor(mesh.normal, 'VEC3'))
      .setMaterial(doc.createMaterial(name).setDoubleSided(true));
    if (mesh.uv) prim.setAttribute('TEXCOORD_0', accessor(mesh.uv, 'VEC2'));
    if (mesh.color) prim.setAttribute('COLOR_0', accessor(mesh.color, 'VEC3'));
    const out = doc.createMesh(name).addPrimitive(prim);
    if (mesh.targets) {
      out.setExtras({ targetNames: mesh.targets.map((t) => t.name) });
      out.setWeights(mesh.targets.map(() => 0));
      for (const t of mesh.targets) {
        prim.addTarget(
          doc
            .createPrimitiveTarget(t.name)
            .setAttribute('POSITION', accessor(t.position, 'VEC3'))
            .setAttribute('NORMAL', accessor(t.normal, 'VEC3')),
        );
      }
    }
    scene.addChild(doc.createNode(name).setMesh(out));
  }
  for (const a of anchors) {
    const node = doc.createNode(`anchor.${a.name}`).setTranslation([...a.position]);
    if (a.rotation) node.setRotation([...a.rotation]);
    scene.addChild(node);
  }

  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  await doc.transform(
    reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8, quantizationVolume: 'scene' }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizationVolume: 'scene' }),
  );
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const bytes = await io.writeBinary(doc);
  const { writeFile, mkdir } = await import('node:fs/promises');
  const { dirname } = await import('node:path');
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  return bytes.byteLength;
}
