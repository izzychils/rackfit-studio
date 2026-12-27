import type { Category, Product } from './schema.ts';

export const SORTS = ['featured', 'new', 'price-up', 'price-down', 'name'] as const;
export type Sort = (typeof SORTS)[number];

export interface ShopQuery {
  text: string;
  category: Category | 'all';
  sort: Sort;
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Everything about a product a shopper might type. */
const wordsOf = (p: Product): string =>
  fold([p.name, p.category, p.summary, p.material, p.asset.finish, ...p.colorways.map((c) => c.label)].join(' '));

const ORDER: Record<Sort, (a: Product, b: Product) => number> = {
  featured: (a, b) => Number(b.hero) - Number(a.hero),
  new: (a, b) => Number(b.fresh) - Number(a.fresh),
  // Different currencies are not converted.
  'price-up': (a, b) => a.price.amount - b.price.amount,
  'price-down': (a, b) => b.price.amount - a.price.amount,
  name: (a, b) => a.name.localeCompare(b.name),
};

/** Every word typed has to appear somewhere, in any order. */
export function searchProducts(products: readonly Product[], { text, category, sort }: ShopQuery): Product[] {
  const terms = fold(text).split(/\s+/).filter(Boolean);
  return products
    .filter((p) => category === 'all' || p.category === category)
    .filter((p) => {
      const words = wordsOf(p);
      return terms.every((t) => words.includes(t));
    })
    .sort(ORDER[sort]);
}
