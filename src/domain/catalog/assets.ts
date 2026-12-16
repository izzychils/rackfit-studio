import { isInAuthoredRange, MORPHS, type AvatarProfile, type Morph, type PresetId } from '../avatar/profile.ts';
import type { Product } from './schema.ts';

export interface AssetFile {
  path: string;
  bytes: number;
}

/** Geometry for one size on one avatar preset. */
export interface FittedAsset extends AssetFile {
  /** Largest body, in cm, this size was actually draped over. */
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

export type PreviewAvailability =
  | { available: true; asset: FittedAsset }
  | { available: false; reason: 'not-authored' | 'too-small' | 'outside-range'; exceeded: Morph[] };

/**
 * Whether a size can honestly be shown on this avatar. A size that was never
 * draped over a body this large has no shape to show, so the answer is "no"
 * rather than a stretched guess.
 */
export function previewAvailability(
  manifest: AssetManifest,
  product: Product,
  sizeId: string,
  profile: AvatarProfile,
): PreviewAvailability {
  const asset = manifest.products[product.id]?.fitted[profile.presetId]?.[sizeId];
  if (!asset) {
    const authored = product.asset.fittedSizeIds.includes(sizeId);
    // Authored but missing means the bake found it cannot go around this preset.
    return { available: false, reason: authored ? 'too-small' : 'not-authored', exceeded: [] };
  }
  // The avatar itself only covers an authored range of bodies.
  const outside = MORPHS.filter((m) => !isInAuthoredRange(profile.presetId, m, profile.dimensions[m]));
  if (outside.length > 0) return { available: false, reason: 'outside-range', exceeded: outside };
  const exceeded = MORPHS.filter((m) => profile.dimensions[m] > asset.limits[m]);
  return exceeded.length > 0 ? { available: false, reason: 'too-small', exceeded } : { available: true, asset };
}
