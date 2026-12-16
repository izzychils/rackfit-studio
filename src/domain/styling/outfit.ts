import type { AvatarProfile } from '../avatar/profile.ts';
import { previewAvailability, type AssetManifest } from '../catalog/assets.ts';
import type { Catalog, Selection } from '../catalog/catalog.ts';
import { isFitted, placeOf, type Place } from '../catalog/kinds.ts';

/** A piece named by product and colour, e.g. in an outfit or a link. */
export interface PieceRef {
  productId: string;
  colorId?: string;
}

/**
 * Turns pieces into something the avatar can wear. Sized pieces get the first
 * size that really goes around this body, starting from the usual one. Pieces
 * that cannot be worn here, or whose place is taken, are left out.
 */
export function dress(
  catalog: Catalog,
  manifest: AssetManifest,
  profile: AvatarProfile,
  pieces: readonly PieceRef[],
  taken: readonly Place[] = [],
): Selection[] {
  const used = new Set<Place>(taken);
  const worn: Selection[] = [];
  for (const { productId, colorId } of pieces) {
    const base = catalog.resolve({ productId, ...(colorId && { colorId }) });
    if (!base) continue;
    const { product } = base;
    const place = placeOf(product.asset.kind);
    if (used.has(place)) continue;
    if (!isFitted(product.asset.kind)) {
      used.add(place);
      worn.push(base);
      continue;
    }
    const order = [product.defaultSizeId, ...product.asset.fittedSizeIds];
    const sizeId = order.find((id) => previewAvailability(manifest, product, id, profile).available);
    const sized = sizeId && catalog.resolve({ productId, colorId: base.colorway.id, sizeId });
    if (!sized) continue;
    used.add(place);
    worn.push(sized);
  }
  return worn;
}
