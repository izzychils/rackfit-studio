import type { AssetManifest } from '../domain/catalog/assets.ts';
import type { Product } from '../domain/catalog/schema.ts';
import json from './asset-manifest.json';

/** Every baked 3D file, written by tools/assets. */
export const assets = json as unknown as AssetManifest;

/** The version of a product that hangs on the rail or sits on a shelf. */
export function displayPath(product: Product): string {
  const path = assets.products[product.id]?.display?.path;
  if (!path) throw new Error(`No display asset for ${product.id}. Run npm run assets:bake.`);
  return path;
}
