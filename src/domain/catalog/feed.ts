import { z } from 'zod';
import { Catalog } from './catalog.ts';
import { CATEGORIES, type Category, type Colorway, type Mode, type Product, type SizeSpec } from './schema.ts';

/**
 * The shop's products as the API lists them. The API knows what is for sale:
 * names, prices, colours and stock. This site knows the shapes: 3D files and
 * spec sheets. merge() puts the two together by product id.
 */
const feedColorSchema = z.object({
  id: z.string(),
  label: z.string(),
  hex_code: z.string().nullable(),
  available: z.boolean(),
  garment_image_url: z.string().nullable(),
});

export const feedProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  price: z.number().nullable(),
  currency: z.string().length(3),
  sizes: z.array(z.string()),
  modes: z.array(z.string()),
  photo_try_on: z.boolean(),
  /** True while the price is one we made up. */
  sample: z.boolean().optional(),
  colourways: z.array(feedColorSchema),
});
export type FeedProduct = z.infer<typeof feedProductSchema>;

/** One product written wrongly is left out. It does not take the shop down with it. */
export const feedSchema = z
  .object({ products: z.array(z.unknown()) })
  .transform(({ products }) => products.flatMap((p) => feedProductSchema.safeParse(p).data ?? []));

type Price = Product['price'];

/** A product with pictures but no 3D shape. It can be shown, bought and tried on a photo. */
export interface PicturePiece {
  id: string;
  name: string;
  summary: string | null;
  category: Category | null;
  /** The category as the seller wrote it, for one we have no name for. */
  kind: string | null;
  price: Price | null;
  sizes: readonly string[];
  colorways: readonly {
    id: string;
    label: string;
    hex: string | null;
    available: boolean;
    picture: string | null;
    photo: boolean;
  }[];
}

const priceOf = (p: FeedProduct): Price | null =>
  p.price === null ? null : { amount: p.price, currency: p.currency, placeholder: p.sample ?? false };

/** A second tone for a colour the seller added, since only one was given. */
function darker(hex: string): string {
  const part = (at: number) => Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.78);
  return `#${[1, 3, 5].map((at) => part(at).toString(16).padStart(2, '0')).join('')}`;
}

function colorsOf(product: Product, live: FeedProduct): Colorway[] {
  if (live.colourways.length === 0) return product.colorways.map((c) => ({ ...c, photo: false }));
  const colors = live.colourways.flatMap((c): Colorway[] => {
    const state = { label: c.label, available: c.available, photo: c.garment_image_url !== null };
    const known = product.colorways.find((k) => k.id === c.id);
    // Our own colours keep their hex, so the 3D cloth matches its picture.
    if (known) return [{ ...known, ...state }];
    // The cloth can be dyed any colour, but the shop needs a picture of it too.
    if (!c.hex_code || !c.garment_image_url) return [];
    const hex = c.hex_code.toLowerCase();
    return [{ id: c.id, hex, trimHex: darker(hex), picture: c.garment_image_url, ...state }];
  });
  return colors.length > 0 ? colors : product.colorways.map((c) => ({ ...c, photo: false }));
}

function sizesOf(product: Product, live: FeedProduct): SizeSpec[] {
  const sold = new Set(live.sizes.map((s) => s.trim().toLowerCase()));
  const known = product.sizes.some((s) => sold.has(s.label.toLowerCase()));
  // No sizes listed, or none we recognise, says nothing about stock.
  return known ? product.sizes.map((s) => ({ ...s, available: sold.has(s.label.toLowerCase()) })) : product.sizes;
}

function modesOf(product: Product, live: FeedProduct): Mode[] {
  const shown = new Set(live.modes);
  const modes = product.modes.filter((m) =>
    m === 'fit' || m === 'avatar' ? shown.has('avatar') : m === 'rack' && shown.has('rack'),
  );
  return live.photo_try_on ? [...modes, 'photo'] : modes;
}

function overlay(product: Product, live: FeedProduct): Product {
  const sizes = sizesOf(product, live);
  const usual = sizes.find((s) => s.id === product.defaultSizeId);
  return {
    ...product,
    name: live.name,
    summary: live.description?.trim() || product.summary,
    price: priceOf(live) ?? product.price,
    modes: modesOf(product, live),
    colorways: colorsOf(product, live),
    sizes,
    defaultSizeId: usual?.available ? usual.id : (sizes.find((s) => s.available)?.id ?? product.defaultSizeId),
  };
}

/** Words sellers use for our categories. The API takes any text. */
const FAMILY: Record<Category, readonly string[]> = {
  tops: ['top', 'shirt', 'blouse', 'tee', 't-shirt', 'knitwear', 'hoodie'],
  bottoms: ['bottom', 'trouser', 'pant', 'jean', 'denim', 'short', 'skirt'],
  'one-piece': ['dress', 'jumpsuit', 'gown', 'one piece', 'playsuit'],
  outerwear: ['jacket', 'coat', 'vest', 'blazer'],
  shoes: ['shoe', 'footwear', 'sneaker', 'boot', 'sandal'],
  accessories: ['accessory', 'bag', 'hat', 'cap', 'eyewear', 'sunglasses', 'jewellery', 'jewelry'],
};

function categoryOf(text: string | null): Category | null {
  const word = text?.trim().toLowerCase() ?? '';
  const known = CATEGORIES.find((c) => c === word || FAMILY[c].some((f) => word === f || word === `${f}s` || word === `${f}es`));
  return known ?? null;
}

const pictureOnly = (p: FeedProduct): PicturePiece => ({
  id: p.id,
  name: p.name,
  summary: p.description?.trim() || null,
  category: categoryOf(p.category),
  kind: p.category?.trim() || null,
  price: priceOf(p),
  sizes: p.sizes,
  colorways: p.colourways.map((c) => ({
    id: c.id,
    label: c.label,
    hex: c.hex_code,
    available: c.available,
    picture: c.garment_image_url,
    photo: p.photo_try_on && c.available && c.garment_image_url !== null,
  })),
});

/** A piece of ours without a price in the API yet keeps our sample price, on the page and in the cart alike. */
export function withSamplePrices(wardrobe: Catalog, feed: readonly FeedProduct[]): FeedProduct[] {
  return feed.map((p) => {
    const ours = p.price === null ? wardrobe.find(p.id)?.price : undefined;
    return ours ? { ...p, price: ours.amount, currency: ours.currency, sample: true } : p;
  });
}

/**
 * What the shop sells right now. Once the API lists any piece this site has a
 * shape for, it is in charge of all of them: a piece it leaves out is hidden.
 * Until then our own pieces stay, so an empty database is not an empty shop.
 */
export function merge(wardrobe: Catalog, feed: readonly FeedProduct[] | null): Catalog {
  if (!feed) return wardrobe;
  const pieces = feed.flatMap((live) => {
    const product = wardrobe.find(live.id);
    return product ? [overlay(product, live)] : [];
  });
  const extras = feed.filter((p) => !wardrobe.find(p.id)).map(pictureOnly);
  return new Catalog(pieces.length > 0 ? pieces : wardrobe.products, extras);
}
