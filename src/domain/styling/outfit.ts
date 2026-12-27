import type { AvatarProfile } from '../avatar/profile.ts';
import { goesAround, type AssetManifest } from '../catalog/assets.ts';
import type { Catalog, Selection } from '../catalog/catalog.ts';
import { conflictsWith, isFitted, placeOf, PLACES, type Place } from '../catalog/kinds.ts';

/** A piece named by product and colour, e.g. in an outfit or a link. */
export interface PieceRef {
  productId: string;
  colorId?: string;
  /** Only when the shopper picked the size. Otherwise the body decides. */
  sizeId?: string;
}

/** What the shopper has put on, part by part. Null means they took that part off. */
export type Worn = Partial<Record<Place, PieceRef | null>>;

/** Their own choices first, then whatever the house suggests for the parts they left open. */
export const wearing = (
  worn: Worn,
  suggested: readonly PieceRef[],
  placeOfPiece: (id: string) => Place | undefined,
): PieceRef[] => [
  // Always in the same order, whatever was put on first.
  ...PLACES.flatMap((place) => worn[place] ?? []),
  ...suggested.filter((p) => {
    const place = placeOfPiece(p.productId);
    return place !== undefined && worn[place] === undefined && !conflictsWith(place).some((c) => worn[c]);
  }),
];

/** What has to come off before a piece can go on. Only what the shopper chose counts, not what the house added. */
export const inTheWay = (worn: Worn, place: Place): Place[] => conflictsWith(place).filter((c) => worn[c]);

/**
 * Turns pieces into something the avatar can wear. Sized pieces get the first
 * size that really goes around this body, starting from the usual one, and the
 * largest when none does. Pieces whose place is taken are left out.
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
  for (const { productId, colorId, sizeId } of pieces) {
    const base = catalog.resolve({ productId, ...(colorId && { colorId }), ...(sizeId && { sizeId }) });
    if (!base) continue;
    const { product } = base;
    const place = placeOf(product);
    if (used.has(place) || conflictsWith(place).some((c) => used.has(c))) continue;
    used.add(place);
    if (sizeId || !isFitted(product.asset.kind)) {
      worn.push(base);
      continue;
    }
    const order = [product.defaultSizeId, ...product.asset.fittedSizeIds];
    const fits = order.find((id) => goesAround(manifest, product, id, profile)) ?? order.at(-1)!;
    worn.push(catalog.resolve({ productId, colorId: base.colorway.id, sizeId: fits }) ?? base);
  }
  return worn;
}
