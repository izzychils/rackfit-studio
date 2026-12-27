import { Box3, Group, Mesh, Vector2, type BufferGeometry, type Object3D } from 'three';
import type { Colorway, Finish } from '@/domain/catalog/schema';
import { ClothMaterial, createClothDepth, type GarmentEffects } from '../materials/cloth-material';
import type { Slot } from '../materials/slots';
import { createBreeze, type Breeze } from '../shaders/breeze';
import { createLayer, setLayer, type Under } from '../shaders/layer';
import type { Print } from '../shaders/print';
import { createWipe } from '../shaders/wipe';
import { adoptMorphs, setMorphs } from './morphs';

const WIPE_SECONDS = 0.85;
let made = 0;

/**
 * One garment on screen: baked geometry plus its own materials. Geometry is
 * shared between copies, so showing a size twice costs no extra memory.
 */
export class Garment extends Group {
  /** Extent in metres, at rest. */
  readonly bounds = new Box3();
  readonly #materials: ClothMaterial[] = [];
  readonly #meshes: Mesh[] = [];
  readonly #effects: GarmentEffects;
  #colorId: string;

  constructor(source: Object3D, finish: Finish, colorway: Colorway, print?: Print) {
    super();
    this.#colorId = colorway.id;
    this.#effects = {
      wipe: createWipe(),
      breeze: createBreeze((made++ * 0.618) % 1),
      layer: createLayer(),
      ...(print && { print }),
    };
    const depth = createClothDepth(this.#effects.breeze, this.#effects.layer);
    source.updateWorldMatrix(true, true);
    source.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const original = node as Mesh<BufferGeometry>;
      const slot = (Array.isArray(original.material) ? original.material[0]?.name : original.material.name) as Slot;
      const material = new ClothMaterial(slot, finish, colorway, this.#effects);
      const mesh = new Mesh(original.geometry, material);
      mesh.name = slot;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(original.matrixWorld);
      mesh.castShadow = slot !== 'stitch';
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
      // Blend shapes and wind move vertices outside the rest bounds.
      mesh.frustumCulled = false;
      adoptMorphs(mesh, original);
      this.#materials.push(material);
      this.#meshes.push(mesh);
      this.add(mesh);
      original.geometry.computeBoundingBox();
      if (original.geometry.boundingBox)
        this.bounds.union(original.geometry.boundingBox.clone().applyMatrix4(original.matrixWorld));
    });
    // Files store quantised positions. Shaders work in metres.
    const e = this.#meshes[0]?.matrix.elements;
    this.breeze.unit.value = e?.[0] ?? 1;
    this.breeze.origin.value.set(e?.[12] ?? 0, e?.[13] ?? 0, e?.[14] ?? 0);
    this.#effects.wipe.range.value = new Vector2(this.bounds.min.y, this.bounds.max.y);
  }

  get breeze(): Breeze {
    return this.#effects.breeze;
  }

  setColorway(colorway: Colorway, animate: boolean): void {
    if (colorway.id === this.#colorId) return;
    this.#colorId = colorway.id;
    for (const m of this.#materials) m.setColorway(colorway);
    this.#effects.wipe.progress.value = animate ? 0 : 1;
  }

  /** Puts this piece under another one. */
  wearUnder(under: Under): void {
    setLayer(this.#effects.layer, under);
  }

  setInfluences(influences: Readonly<Record<string, number>>): void {
    for (const mesh of this.#meshes) setMorphs(mesh, influences);
  }

  /** Advances the colour wipe. Returns true while it still has work to do. */
  tick(dt: number): boolean {
    const { progress, time } = this.#effects.wipe;
    if (progress.value >= 1) return false;
    progress.value = Math.min(1, progress.value + dt / WIPE_SECONDS);
    time.value += dt;
    return true;
  }

  override dispose(): void {
    for (const m of this.#materials) m.dispose();
    this.#meshes[0]?.customDepthMaterial?.dispose();
  }
}
