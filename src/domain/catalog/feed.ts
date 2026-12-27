import { z } from 'zod';
import { Catalog } from './catalog.ts';
import { productSchema, type Category, type Colorway, type Product } from './schema.ts';

/**
 * The products the API lists. They arrive in exactly the shape of productSchema,
 * so they are what the shop sells, word for word. Two things stay with this
 * site: the 3D files, and the finer grouping of its own rail.
 */

/** One product written wrongly is left out. It does not take the shop down with it. */
export const feedSchema = z
  .object({ products: z.array(z.unknown()) })
  .transform(({ products }) => products.flatMap((p) => productSchema.safeParse(p).data ?? []));

/** The API sorts everything into these four. */
export const API_CATEGORIES = ['tops', 'bottoms', 'shoes', 'accessories'] as const satisfies readonly Category[];
export type ApiCategory = (typeof API_CATEGORIES)[number];

/** Where each of our groups goes over there. A jacket and a dress are both "tops". */
export const API_CATEGORY: Record<Category, ApiCategory> = {
  tops: 'tops',
  outerwear: 'tops',
  'one-piece': 'tops',
  bottoms: 'bottoms',
  shoes: 'shoes',
  accessories: 'accessories',
};

/** A piece of ours, written the way the API takes it. It refuses fields it does not know, and stock is set apart. */
export function toApi(product: Product): Omit<Product, 'stock'> {
  const { stock: _stock, ...rest } = product;
  return { ...rest, category: API_CATEGORY[product.category] };
}

/** A colour the seller added can be dyed onto the 3D cloth, but the pages need a picture of it too. */
function colorsOf(ours: Product, live: Product): Colorway[] {
  const shown = live.colorways.flatMap((c) => {
    const known = ours.colorways.find((k) => k.id === c.id);
    // Our own colours keep the hex their picture was taken in.
    if (known) return [{ ...c, hex: known.hex, trimHex: known.trimHex }];
    return c.picture ? [c] : [];
  });
  return shown.length > 0 ? shown : ours.colorways.map((c) => ({ ...c, available: false, photo: false }));
}

/** The usual size, unless it is not sold any more. */
function defaultSizeOf({ defaultSizeId, sizes }: Product): string {
  const usual = sizes.find((s) => s.id === defaultSizeId);
  return usual?.available ? usual.id : (sizes.find((s) => s.available)?.id ?? defaultSizeId);
}

/** A listed piece that this site has 3D files for. */
const withShape = (ours: Product, live: Product): Product => ({
  ...live,
  category: API_CATEGORY[ours.category] === live.category ? ours.category : live.category,
  colorways: colorsOf(ours, live),
  defaultSizeId: defaultSizeOf(live),
  // The files are built with this site, so what is said about them is too.
  asset: ours.asset,
});

/**
 * What the shop sells. The API is in charge of all of it: a piece it leaves out
 * is hidden. Until it lists a piece we can draw, our own stay, because a studio
 * without clothes is no use to anybody.
 */
export function assortment(wardrobe: Catalog, feed: readonly Product[] | null): Catalog {
  if (!feed || feed.length === 0) return wardrobe;
  const pieces = feed.flatMap((live) => {
    const ours = wardrobe.find(live.id);
    return ours ? [withShape(ours, live)] : [];
  });
  const extras = feed.filter((p) => !wardrobe.find(p.id));
  return new Catalog(pieces.length > 0 ? pieces : wardrobe.products, extras);
}

/** A product as it travels to the browser: only what differs from the one built into the page. */
export type Packed = Partial<Product> & Pick<Product, 'id'>;

export const pack = (wardrobe: Catalog, feed: readonly Product[]): Packed[] =>
  feed.map((live) => {
    const ours = wardrobe.find(live.id);
    if (!ours) return live;
    const keys = new Set([...Object.keys(ours), ...Object.keys(live)]) as Set<keyof Product>;
    const changed = [...keys].filter((k) => JSON.stringify(ours[k]) !== JSON.stringify(live[k]));
    return { ...Object.fromEntries(changed.map((k) => [k, live[k]])), id: live.id };
  });

export const unpack = (wardrobe: Catalog, packed: readonly Packed[]): Product[] =>
  packed.map((p) => ({ ...wardrobe.find(p.id), ...p }) as Product);
