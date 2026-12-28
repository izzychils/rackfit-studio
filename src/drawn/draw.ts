import { readGlb, type Solid } from './glb';
import { drawFloor, drawPart, lens, type Sheet } from './raster';
import { castShadow } from './shadow';
import { shape, type Shaped } from './shape';
import type { Artwork, Model, Picture } from './types';

/** Enough for an outfit and the last few pieces that were tried. */
const KEPT = 14;

/** The newest last. A slow phone has little memory, so old files are let go. */
class Shelf<T> {
  readonly #items = new Map<string, T>();
  readonly #size: number;
  constructor(size: number) {
    this.#size = size;
  }
  get(key: string, make: () => T): T {
    const item = this.#items.get(key) ?? make();
    this.#items.delete(key);
    this.#items.set(key, item);
    for (const oldest of this.#items.keys()) {
      if (this.#items.size <= this.#size) break;
      this.#items.delete(oldest);
    }
    return item;
  }
  drop(key: string): void {
    this.#items.delete(key);
  }
}

export type Fetch = (path: string) => Promise<ArrayBuffer>;

export interface Drawing {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  /** Milliseconds it took to draw, without waiting for files. */
  took: number;
}

/** Draws pictures one after another, and remembers what it needed for the last few. */
export class Draughtsman {
  readonly #fetch: Fetch;
  readonly #solids = new Shelf<Promise<Solid>>(KEPT);
  readonly #shaped = new Shelf<Shaped[]>(KEPT);
  readonly #artworks = new Map<string, Artwork>();

  constructor(fetch: Fetch) {
    this.#fetch = fetch;
  }

  /** Takes in artwork. The same name again replaces it. */
  keep(artwork: Artwork): void {
    this.#artworks.set(artwork.name, artwork);
  }

  async draw({ width, height, scenes }: Picture): Promise<Drawing> {
    const paths = new Set(scenes.flatMap((s) => s.models.flatMap((m) => [m.path, m.held?.path ?? m.path])));
    const solids = new Map(await Promise.all([...paths].map(async (path) => [path, await this.#solid(path)] as const)));

    const started = performance.now();
    const bytes = new Uint8ClampedArray(width * height * 4);
    const sheet: Sheet = { width, height, pixels: new Uint32Array(bytes.buffer), near: new Float32Array(width * height) };
    for (const scene of scenes) {
      const look = lens(scene);
      const pieces = scene.models.map((model) => this.#shape(model, solids));
      const shade = castShadow(pieces.flat(), look.cos, look.sin);
      pieces.forEach((parts, i) => {
        const model = scene.models[i]!;
        const art = model.print === undefined ? undefined : this.#artworks.get(model.print);
        // The shape is remembered from before. Its colours are the ones asked for now.
        for (const part of parts) drawPart(sheet, scene, look, { ...part, model }, shade, art);
      });
      if (scene.grounded) drawFloor(sheet, scene, look);
    }
    return { pixels: bytes, took: performance.now() - started };
  }

  #solid(path: string): Promise<Solid> {
    return this.#solids.get(path, () => {
      const solid = this.#fetch(path).then(readGlb);
      // A lost connection must not be remembered as the answer.
      solid.catch(() => this.#solids.drop(path));
      return solid;
    });
  }

  #shape(model: Model, solids: ReadonlyMap<string, Solid>): Shaped[] {
    const { coats: _coats, skin: _skin, ...rest } = model;
    return this.#shaped.get(JSON.stringify([rest, Object.keys(model.coats)]), () =>
      shape(solids.get(model.path)!, model, (path, name) => {
        const anchor = solids.get(path)?.anchors[name];
        if (!anchor) throw new Error(`The avatar file has no "${name}" anchor. Run npm run assets:bake.`);
        return anchor;
      }),
    );
  }
}
