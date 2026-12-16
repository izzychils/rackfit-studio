import { catalog } from '@/content';
import { toVariantId, type VariantId } from '@/domain/catalog/catalog';
import type { Category, Colorway, Product } from '@/domain/catalog/schema';

/** One thing on the rail or shelf. */
export interface Piece {
  id: VariantId;
  product: Product;
  colorway: Colorway;
}

/** Fewer styles than this would leave a rail looking bare. */
const FULL_RAIL = 6;

function arrange(category: Category): Piece[] {
  const products = catalog.inCategory(category);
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

const byCategory = new Map<Category, Piece[]>();

export function piecesIn(category: Category): Piece[] {
  let pieces = byCategory.get(category);
  if (!pieces) byCategory.set(category, (pieces = arrange(category)));
  return pieces;
}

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
  shoes: 'Shoes',
  accessories: 'Accessories',
};

/** Shoes and accessories sit on shelves. Everything else hangs. */
export const isShelved = (category: Category): boolean => category === 'shoes' || category === 'accessories';

export const stillPath = (product: Product, colorway: Colorway): string => `/assets/garments/${product.id}.${colorway.id}.png`;
