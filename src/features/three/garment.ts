import { Box3, Group, Mesh, MeshDepthMaterial, RGBADepthPacking, Vector2, type BufferGeometry, type Object3D } from 'three';
import type { Colorway, Finish } from '@/domain/catalog/schema';
import { ClothMaterial, createWipe, type Slot, type Wipe } from './materials';
import { adoptMorphs, setMorphs } from './morphs';

const WIPE_SECONDS = 0.85;

/**
 * One garment on screen: baked geometry plus its own materials. Geometry is
 * shared between copies, so showing a size twice costs no extra memory.
 */
export class Garment extends Group {
  /** Extent in metres, at rest. */
  readonly bounds = new Box3();
  readonly #materials: ClothMaterial[] = [];
  readonly #meshes: Mesh[] = [];
  readonly #wipe: Wipe = createWipe();
  #colorId: string;

  constructor(source: Object3D, finish: Finish, colorway: Colorway) {
    super();
    this.#colorId = colorway.id;
    source.updateWorldMatrix(true, true);
    source.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const original = node as Mesh<BufferGeometry>;
      const slot = (Array.isArray(original.material) ? original.material[0]?.name : original.material.name) as Slot;
      const material = new ClothMaterial(slot, finish, colorway, this.#wipe);
      const mesh = new Mesh(original.geometry, material);
      mesh.name = slot;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(original.matrixWorld);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // The default depth pass culls by side. Cloth is one sheet thick.
      mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: material.side });
      // Blend shapes move vertices outside the rest bounds.
      mesh.frustumCulled = !original.geometry.morphAttributes['position'];
      adoptMorphs(mesh, original);
      this.#materials.push(material);
      this.#meshes.push(mesh);
      this.add(mesh);
      original.geometry.computeBoundingBox();
      if (original.geometry.boundingBox)
        this.bounds.union(original.geometry.boundingBox.clone().applyMatrix4(original.matrixWorld));
    });
    // Files store quantised positions. The shader needs the wipe in that space.
    const e = this.#meshes[0]?.matrix.elements;
    const scale = e?.[5] ?? 1;
    const shift = e?.[13] ?? 0;
    this.#wipe.unit.value = scale;
    this.#wipe.range.value = new Vector2((this.bounds.min.y - shift) / scale, (this.bounds.max.y - shift) / scale);
  }

  setColorway(colorway: Colorway, animate: boolean): void {
    if (colorway.id === this.#colorId) return;
    this.#colorId = colorway.id;
    for (const m of this.#materials) m.setColorway(colorway);
    this.#wipe.progress.value = animate ? 0 : 1;
  }

  setInfluences(influences: Readonly<Record<string, number>>): void {
    for (const mesh of this.#meshes) setMorphs(mesh, influences);
  }

  /** Advances the colour wipe. Returns true while it still has work to do. */
  tick(dt: number): boolean {
    const { progress, time } = this.#wipe;
    if (progress.value >= 1) return false;
    progress.value = Math.min(1, progress.value + dt / WIPE_SECONDS);
    time.value += dt;
    return true;
  }

  override dispose(): void {
    for (const m of this.#materials) m.dispose();
    for (const m of this.#meshes) m.customDepthMaterial?.dispose();
  }
}
