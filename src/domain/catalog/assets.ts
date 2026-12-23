import { MORPHS, morphInfluence, PRESETS, type AvatarProfile, type Morph, type PresetId } from '../avatar/profile.ts';
import type { Product } from './schema.ts';

export interface AssetFile {
  path: string;
  bytes: number;
}

/** Geometry for one size on one avatar preset. */
export interface FittedAsset extends AssetFile {
  /** Largest body, in cm, this size goes around in real cloth. Past it, the shape is stretched. */
  limits: Record<Morph, number>;
}

/** Written by tools/assets/bake.ts. Do not edit asset-manifest.json by hand. */
export interface AssetManifest {
  avatars: Partial<Record<PresetId, AssetFile>>;
  products: Record<
    string,
    {
      /** On a hanger, on the shelf, or on its own. */
      display?: AssetFile;
      fitted: Partial<Record<PresetId, Record<string, FittedAsset>>>;
    }
  >;
}

export type Preview =
  | {
      available: true;
      asset: FittedAsset;
      /** Where the body is larger than the cloth. It is drawn stretched there, and has to say so. */
      stretched: Morph[];
      /** Numbers the mannequin cannot take. It shows the nearest it can. */
      outside: Morph[];
    }
  | { available: false };

/**
 * How a size can be shown on this avatar. Every size can be: one that is too
 * small is pulled over the body and named as stretched, never passed off as a fit.
 */
export function previewOf(manifest: AssetManifest, product: Product, sizeId: string, profile: AvatarProfile): Preview {
  const asset = manifest.products[product.id]?.fitted[profile.presetId]?.[sizeId];
  if (!asset) return { available: false };
  const { range } = PRESETS[profile.presetId];
  const body = profile.dimensions;
  return {
    available: true,
    asset,
    stretched: MORPHS.filter((m) => body[m] > asset.limits[m]),
    outside: MORPHS.filter((m) => body[m] < range[m][0] || body[m] > range[m][1]),
  };
}

/** Whether a size goes around this body without being stretched. */
export function goesAround(manifest: AssetManifest, product: Product, sizeId: string, profile: AvatarProfile): boolean {
  const preview = previewOf(manifest, product, sizeId, profile);
  return preview.available && preview.stretched.length === 0;
}

/** Name of the blend shape that takes over where the cloth runs out. */
export const strainShape = (morph: Morph): string => `${morph}+`;

/**
 * Blend shape values for a garment on a body. Real cloth moves up to its limit,
 * and the stretched shape carries on from there.
 */
export function garmentShapes(
  presetId: PresetId,
  limits: Record<Morph, number>,
  body: Readonly<Record<Morph, number>>,
): Record<string, number> {
  const shapes: Record<string, number> = {};
  for (const morph of MORPHS) {
    const limit = morphInfluence(presetId, morph, limits[morph]);
    shapes[morph] = Math.min(body[morph], limit);
    if (limit < 1) shapes[strainShape(morph)] = Math.max(0, (body[morph] - limit) / (1 - limit));
  }
  return shapes;
}
