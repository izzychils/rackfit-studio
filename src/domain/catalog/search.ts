import type { PicturePiece } from './feed.ts';
import type { Category, Product } from './schema.ts';

export const SORTS = ['featured', 'new', 'price-up', 'price-down', 'name'] as const;
export type Sort = (typeof SORTS)[number];

export interface ShopQuery {
  text: string;
  /** "other" is for pieces whose category this site has no name for. */
  category: Category | 'all' | 'other';
  sort: Sort;
}

/** Anything the shop can put on a card. Only a Product has a 3D shape. */
export type ShopItem = Product | PicturePiece;
export const hasShape = (item: ShopItem): item is Product => 'asset' in item;

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Everything about a product a shopper might type. */
const wordsOf = (p: ShopItem): string =>
  fold(
    [
      p.name,
      p.category,
      p.summary,
      ...(hasShape(p) ? [p.material, p.asset.finish] : [p.kind]),
      ...p.colorways.map((c) => c.label),
    ].join(' '),
  );

const flag = (p: ShopItem, key: 'hero' | 'fresh') => Number(hasShape(p) && p[key]);

/** Different currencies are not converted, and an unknown price always goes last. */
function byPrice(direction: 1 | -1) {
  return (a: ShopItem, b: ShopItem) => {
    if (!a.price || !b.price) return Number(!a.price) - Number(!b.price);
    return (a.price.amount - b.price.amount) * direction;
  };
}

const ORDER: Record<Sort, (a: ShopItem, b: ShopItem) => number> = {
  featured: (a, b) => flag(b, 'hero') - flag(a, 'hero'),
  new: (a, b) => flag(b, 'fresh') - flag(a, 'fresh'),
  'price-up': byPrice(1),
  'price-down': byPrice(-1),
  name: (a, b) => a.name.localeCompare(b.name),
};

/** Every word typed has to appear somewhere, in any order. */
export function searchProducts<T extends ShopItem>(products: readonly T[], { text, category, sort }: ShopQuery): T[] {
  const terms = fold(text).split(/\s+/).filter(Boolean);
  return products
    .filter((p) => category === 'all' || (p.category ?? 'other') === category)
    .filter((p) => {
      const words = wordsOf(p);
      return terms.every((t) => words.includes(t));
    })
    .sort(ORDER[sort]);
}
