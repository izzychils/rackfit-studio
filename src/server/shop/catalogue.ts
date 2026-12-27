import type { FeedProduct } from '../../domain/catalog/feed.ts';
import type { Catalog } from '../../domain/catalog/catalog.ts';
import type { ChartSize } from '../../domain/shop/contract/admin.ts';
import type { Shelf } from '../../domain/shop/contract/cart.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import { toKobo, toNaira } from '../../domain/shop/money.ts';
import { LOW_STOCK, suggestSku, variantId } from '../../domain/shop/variant.ts';
import { insertMany, stillOf } from './seed.ts';
import type { Shop } from './shop.ts';

interface ProductRow {
  id: string;
  name: string;
  summary: string;
  category: string;
  source: string;
  sample: boolean;
  sizes: ChartSize[];
}
interface VariantStock {
  id: string;
  productId: string;
  colorId: string;
  sizeId: string;
  priceKobo: number;
  left: number;
}

/** Everything on sale, in the form the pages already read from the try-on API. */
export async function listFeed({ db, vendorId }: Shop, wardrobe: Catalog): Promise<FeedProduct[]> {
  const [products, colors, variants] = await Promise.all([
    db.query<ProductRow>(
      `select p.id, p.name, p.summary, coalesce(c.parent_id, c.id) as category, p.source, p.sample, s.sizes
       from products p join categories c on c.id = p.category_id
       join size_charts s on s.product_id = p.id and s.version = p.size_chart_version
       where p.vendor_id = $1 and p.status = 'published' and c.active order by p.position, p.created_at, p.id`,
      [vendorId],
    ),
    db.query<{ productId: string; id: string; label: string; hex: string; picture: string | null }>(
      `select product_id as "productId", id, label, hex, picture from product_colors order by product_id, position`,
    ),
    db.query<VariantStock>(
      `select id, product_id as "productId", color_id as "colorId", size_id as "sizeId", price_kobo as "priceKobo",
       stock - reserved as left from variants where vendor_id = $1 and active`,
      [vendorId],
    ),
  ]);
  const colorsOf = Map.groupBy(colors.rows, (c) => c.productId);
  const variantsOf = Map.groupBy(variants.rows, (v) => v.productId);
  return products.rows.flatMap((p): FeedProduct[] => {
    const all = variantsOf.get(p.id) ?? [];
    if (all.length === 0) return [];
    const ready = all.filter((v) => v.left > 0);
    const shape = wardrobe.find(p.id);
    return [
      {
        id: p.id,
        name: p.name,
        description: p.summary || null,
        category: p.category,
        price: toNaira(Math.min(...all.map((v) => v.priceKobo))),
        currency: 'NGN',
        sizes: p.sizes.filter((s) => ready.some((v) => v.sizeId === s.id)).map((s) => s.label),
        modes: shape ? ['rack', 'avatar'] : [],
        photo_try_on: shape?.modes.includes('photo') ?? false,
        sample: p.sample,
        colourways: (colorsOf.get(p.id) ?? []).map((c) => ({
          id: c.id,
          label: c.label,
          hex_code: c.hex,
          available: ready.some((v) => v.colorId === c.id),
          garment_image_url: c.picture,
        })),
      },
    ];
  });
}

/** What the feed would be if nobody had touched the shop. Used to send pages nothing when nothing changed. */
export function untouchedFeed(wardrobe: Catalog): FeedProduct[] {
  return wardrobe.products.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.summary,
    category: p.category,
    price: p.price.amount,
    currency: p.price.currency,
    sizes: p.sizes.map((s) => s.label),
    modes: ['rack', 'avatar'],
    photo_try_on: p.modes.includes('photo'),
    sample: p.price.placeholder,
    colourways: p.colorways.map((c) => ({
      id: c.id,
      label: c.label,
      hex_code: c.hex,
      available: true,
      garment_image_url: stillOf(p.id, c.id),
    })),
  }));
}

/** The sizes, prices and counts of one published piece. */
export async function readShelf({ db, vendorId }: Shop, productId: string): Promise<Shelf> {
  const { rows } = await db.query<{ sizes: ChartSize[] }>(
    `select s.sizes from products p join size_charts s on s.product_id = p.id and s.version = p.size_chart_version
     where p.id = $1 and p.vendor_id = $2 and p.status = 'published'`,
    [productId, vendorId],
  );
  if (!rows[0]) throw new ShopError('NOT_FOUND');
  const { rows: variants } = await db.query<Shelf['variants'][number]>(
    `select id, color_id as "colorId", size_id as "sizeId", price_kobo as "priceKobo", stock - reserved as left
     from variants where product_id = $1 and vendor_id = $2 and active order by position, id`,
    [productId, vendorId],
  );
  const sizes = rows[0].sizes.map(({ id, label, measurements = {} }) => ({ id, label, measurements }));
  return { sizes: sizes.filter((s) => variants.some((v) => v.sizeId === s.id)), variants };
}

/** Pieces that are nearly or fully gone. Everything else counts as in stock. */
export async function scarceStock({ db, vendorId }: Shop): Promise<Record<string, number>> {
  const { rows } = await db.query<{ id: string; left: number }>(
    `select id, case when active then stock - reserved else 0 end as left from variants
     where vendor_id = $1 and (not active or stock - reserved <= $2)`,
    [vendorId, LOW_STOCK],
  );
  return Object.fromEntries(rows.map((r) => [r.id, r.left]));
}

/** The API lists sizes and colours but not how many there are, so a new piece starts with this. */
const FROM_API_STOCK = 10;

/**
 * Copies the try-on API's product list into the shop, so a cart is always
 * priced from the same record the page showed. The API stays in charge of
 * names, prices, sizes and colours. Stock, orders and delivery belong here.
 */
export async function takeFromApi(shop: Shop, wardrobe: Catalog, feed: readonly FeedProduct[]): Promise<void> {
  const listed = feed.filter((p) => p.price !== null && p.currency === 'NGN' && p.sizes.length > 0 && p.colourways.length > 0);
  if (listed.length === 0) return;
  await shop.db.transaction(async (tx) => {
    await tx.query('select pg_advisory_xact_lock($1)', [727_227]);
    const { rows: categories } = await tx.query<{ id: string }>('select id from categories where vendor_id = $1', [
      shop.vendorId,
    ]);
    const known = new Set(categories.map((c) => c.id));
    const { rows: charts } = await tx.query<{ id: string; sizes: ChartSize[]; version: number }>(
      `select p.id, s.sizes, s.version from products p
       join size_charts s on s.product_id = p.id and s.version = p.size_chart_version where p.vendor_id = $1`,
      [shop.vendorId],
    );
    const chartOf = new Map(charts.map((c) => [c.id, c]));
    for (const [i, p] of listed.entries()) {
      const category = p.category?.trim().toLowerCase() ?? '';
      const slug = (text: string) =>
        text
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'one-size';
      const chart = chartOf.get(p.id);
      const sizes = chart?.sizes.filter((s) => p.sizes.some((l) => l.trim().toLowerCase() === s.label.toLowerCase())) ?? [];
      const usable: { id: string; label: string }[] =
        sizes.length > 0 ? sizes : p.sizes.map((label) => ({ id: slug(label), label: label.trim() }));
      if (!chart) {
        await tx.query(
          `insert into products (id, vendor_id, category_id, name, summary, status, source, position)
           values ($1, $2, $3, $4, $5, 'published', 'api', $6)`,
          [p.id, shop.vendorId, known.has(category) ? category : 'tops', p.name, p.description ?? '', 1000 + i],
        );
        await tx.query('insert into size_charts (product_id, version, sizes) values ($1, 1, $2::jsonb)', [
          p.id,
          JSON.stringify(usable.map((s) => ({ ...s, measurements: {} }))),
        ]);
      } else {
        await tx.query(
          `update products set name = $2, summary = $3, status = 'published', sample = $4, source = 'api', updated_at = now()
           where id = $1`,
          [p.id, p.name, p.description ?? '', p.sample ?? false],
        );
      }
      const colors = p.colourways.map((c, n) => [p.id, c.id, c.label, c.hex_code ?? '#8a8494', c.garment_image_url, n]);
      await insertMany(
        tx,
        'product_colors',
        { product_id: 'text', id: 'text', label: 'text', hex: 'text', picture: 'text', position: 'integer' },
        colors,
      );
      for (const [, id, label, hex, picture] of colors)
        await tx.query(
          'update product_colors set label = $3, hex = $4, picture = coalesce($5, picture) where product_id = $1 and id = $2',
          [p.id, id, label, hex, picture],
        );
      const wanted = p.colourways
        .filter((c) => c.available)
        .flatMap((c, n) =>
          usable.map((s, m) => ({ ids: { productId: p.id, colorId: c.id, sizeId: s.id }, label: s.label, at: n * 100 + m })),
        );
      await insertMany(
        tx,
        'variants',
        {
          id: 'text',
          vendor_id: 'text',
          product_id: 'text',
          color_id: 'text',
          size_id: 'text',
          size_label: 'text',
          sku: 'text',
          price_kobo: 'bigint',
          stock: 'integer',
          position: 'integer',
        },
        wanted.map(({ ids, label, at }) => [
          variantId(ids),
          shop.vendorId,
          ids.productId,
          ids.colorId,
          ids.sizeId,
          label,
          suggestSku(ids),
          toKobo(p.price!),
          FROM_API_STOCK,
          at,
        ]),
      );
      await tx.query('update variants set price_kobo = $2, active = id = any($3::text[]) where product_id = $1', [
        p.id,
        toKobo(p.price!),
        wanted.map((w) => variantId(w.ids)),
      ]);
    }
    // Once the API lists any of our pieces it is in charge of all of them, and not before.
    if (!listed.some((p) => wardrobe.find(p.id))) return;
    await tx.query(
      `update products set status = 'archived' where vendor_id = $1 and status = 'published' and not (id = any($2::text[]))`,
      [shop.vendorId, listed.map((p) => p.id)],
    );
  });
}
