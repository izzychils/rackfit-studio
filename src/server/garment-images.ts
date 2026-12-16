import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Catalog } from '../domain/catalog/catalog.ts';
import { TryOnError } from '../domain/try-on/failures.ts';

export interface GarmentImage {
  bytes: Buffer;
  hash: string;
}

/**
 * The garment picture for a variant. It is looked up from the catalogue, never
 * from a URL or path the browser sends.
 */
export interface GarmentImages {
  read(variantId: string): Promise<GarmentImage>;
}

export class CatalogGarmentImages implements GarmentImages {
  readonly #catalog: Catalog;
  readonly #directory: string;
  readonly #cache = new Map<string, Promise<GarmentImage>>();

  constructor(catalog: Catalog, directory = join(process.cwd(), 'public/assets/garments')) {
    this.#catalog = catalog;
    this.#directory = directory;
  }

  read(variantId: string): Promise<GarmentImage> {
    const variant = this.#catalog.findVariant(variantId);
    if (!variant) return Promise.reject(new TryOnError('PRODUCT_UNAVAILABLE'));
    const name = `${variant.product.id}.${variant.colorway.id}.png`;
    let image = this.#cache.get(name);
    if (!image) {
      image = this.#load(name).catch((cause: unknown) => {
        this.#cache.delete(name);
        throw new TryOnError('INTERNAL', { cause });
      });
      this.#cache.set(name, image);
    }
    return image;
  }

  /** Stills are transparent for the 2D view. A plain backdrop is safer here. */
  async #load(name: string): Promise<GarmentImage> {
    const file = await readFile(join(this.#directory, name));
    const bytes = await sharp(file).flatten({ background: '#ffffff' }).png().toBuffer();
    return { bytes, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 24) };
  }
}
