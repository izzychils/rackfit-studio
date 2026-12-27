import { catalog, wardrobe } from '@/content';
import { toVariantId, type VariantId } from '@/domain/catalog/catalog';
import { CATEGORIES, type Category, type Colorway, type Product } from '@/domain/catalog/schema';

/** One thing on the rail or shelf. */
export interface Piece {
  id: VariantId;
  product: Product;
  colorway: Colorway;
}

/** Fewer styles than this would leave a rail looking bare. */
const FULL_RAIL = 5;

function arrange(category: Category): Piece[] {
  const products = catalog.inCategory(category).filter((p) => p.modes.includes('rack'));
  const toPiece = (product: Product, colorway: Colorway): Piece => ({
    id: toVariantId(product.id, colorway.id),
    product,
    colorway,
  });
  // A full category shows each style once. A small one hangs every colour.
  return products.flatMap((p) =>
    (products.length >= FULL_RAIL ? p.colorways.slice(0, 1) : p.colorways).map((c) => toPiece(p, c)),
  );
}

let arranged = { version: -1, pieces: new Map<Category, Piece[]>() };

export function piecesIn(category: Category): Piece[] {
  if (arranged.version !== catalog.version) arranged = { version: catalog.version, pieces: new Map() };
  let pieces = arranged.pieces.get(category);
  if (!pieces) arranged.pieces.set(category, (pieces = arrange(category)));
  return pieces;
}

/** Categories with something to show. The seller can empty one. */
export const openCategories = (): Category[] => CATEGORIES.filter((c) => piecesIn(c).length > 0);

/** Where a product sits in its category, preferring the exact colour. */
export function pieceIndex(productId: string, colorId?: string): number {
  const product = catalog.find(productId);
  if (!product) return 0;
  const pieces = piecesIn(product.category);
  const exact = pieces.findIndex((p) => p.product.id === productId && p.colorway.id === colorId);
  return Math.max(0, exact >= 0 ? exact : pieces.findIndex((p) => p.product.id === productId));
}

export const CATEGORY_LABEL: Record<Category, string> = {
  tops: 'Tops',
  bottoms: 'Bottoms',
  'one-piece': 'One-piece',
  outerwear: 'Outerwear',
  shoes: 'Shoes',
  accessories: 'Accessories',
};

/** Shoes and accessories sit on shelves. Everything else hangs. */
export const isShelved = (category: Category): boolean => category === 'shoes' || category === 'accessories';

/** The picture of one colour: our own render, or the seller's for a colour they added. */
export const stillPath = (product: Product, colorway: Colorway): string =>
  colorway.picture ?? `/assets/garments/${product.id}.${colorway.id}.png`;

/** The same for any piece in the shop. A piece the seller added may not have a picture yet. */
export function pictureOf(productId: string, colorId: string, given?: string | null): string | null {
  if (given) return given;
  const added = catalog.listed(productId)?.colorways.find((c) => c.id === colorId)?.picture;
  if (added) return added;
  return wardrobe.findVariant(`${productId}.${colorId}`) ? `/assets/garments/${productId}.${colorId}.png` : null;
}
