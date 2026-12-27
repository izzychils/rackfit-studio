import { Catalog } from '../domain/catalog/catalog.ts';
import { assortment, unpack, type Packed } from '../domain/catalog/feed.ts';
import type { Category } from '../domain/catalog/schema.ts';
import { accessories } from './products/accessories.ts';
import { dresses } from './products/dresses.ts';
import { jersey } from './products/jersey.ts';
import { knitwear } from './products/knitwear.ts';
import { outerwear } from './products/outerwear.ts';
import { shirts } from './products/shirts.ts';
import { shoes } from './products/shoes.ts';
import { skirtProducts, trouserProducts } from './products/trousers.ts';

/**
 * Every piece this site can draw. It is parsed on load, so a bad product fails
 * the build instead of reaching a shopper. Mannequins are dressed from here.
 */
export const wardrobe = Catalog.parse([
  ...outerwear,
  ...[...shirts, ...jersey, ...knitwear].sort((a, b) => Number(b.hero) - Number(a.hero)),
  ...trouserProducts,
  ...skirtProducts,
  ...dresses,
  ...shoes,
  ...accessories,
]);

let selling = wardrobe;
let applied: string | null = null;
let version = 0;

/**
 * What the shop sells right now: the API's list, or the wardrobe until it has
 * one. It is the same for every visitor, so one copy per process is
 * enough. Always read through it, and never keep a product between renders.
 */
export const catalog = {
  get products() {
    return selling.products;
  },
  get extras() {
    return selling.extras;
  },
  /** False while these are the built-in pieces, because the API has not listed any. */
  get live() {
    return selling !== wardrobe;
  },
  /** Goes up when the contents change, for anything worked out from them. */
  get version() {
    return version;
  },
  find: (id: string) => selling.find(id),
  listed: (id: string) => selling.listed(id),
  inCategory: (category: Category) => selling.inCategory(category),
  findVariant: (id: string) => selling.findVariant(id),
  resolve: (ids: Parameters<Catalog['resolve']>[0]) => selling.resolve(ids),
  pick: (ids: Parameters<Catalog['pick']>[0]) => selling.pick(ids),
};

/** Puts a fresh list from the API in place. Null means it did not answer: our own pieces. */
export function applyFeed(feed: readonly Packed[] | null): void {
  const key = JSON.stringify(feed);
  if (key === applied) return;
  applied = key;
  selling = assortment(wardrobe, feed && unpack(wardrobe, feed));
  version += 1;
}
