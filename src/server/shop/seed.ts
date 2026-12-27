import type { Catalog } from '../../domain/catalog/catalog.ts';
import type { Product } from '../../domain/catalog/schema.ts';
import type { ChartSize } from '../../domain/shop/contract/admin.ts';
import { toKobo } from '../../domain/shop/money.ts';
import { suggestSku, variantId } from '../../domain/shop/variant.ts';
import type { Database, Queryable } from '../db/types.ts';
import { STORE, VENDOR } from './shop.ts';

const CATEGORIES: readonly [id: string, name: string, parent: string | null][] = [
  ['tops', 'Tops', null],
  ['bottoms', 'Bottoms', null],
  ['one-piece', 'One-piece', null],
  ['outerwear', 'Outerwear', null],
  ['shoes', 'Shoes', null],
  ['accessories', 'Accessories', null],
  ['hats', 'Hats', 'accessories'],
  ['glasses', 'Glasses', 'accessories'],
  ['bags', 'Bags', 'accessories'],
];

const SOUTH_WEST = ['Ogun', 'Oyo', 'Osun', 'Ondo', 'Ekiti', 'Kwara', 'Edo', 'Delta'];
const REST = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Ebonyi',
  'Enugu',
  'FCT Abuja',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Nasarawa',
  'Niger',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
];
/** Sample fees and times. The shop sets its own on the delivery page. */
const POLICIES: readonly [id: string, name: string, states: string[], naira: number, min: number, max: number][] = [
  ['lagos-standard', 'Standard', ['Lagos'], 2500, 1, 3],
  ['lagos-express', 'Express', ['Lagos'], 5500, 0, 1],
  ['west-standard', 'Standard', SOUTH_WEST, 4500, 2, 4],
  ['nigeria-standard', 'Standard', REST, 6500, 3, 6],
];

/** The pieces that can carry a design, and the area on them that can be printed. */
const PRINTABLE: Record<string, { widthCm: number; heightCm: number; feeNaira: number; days: number }> = {
  'anchor-tee': { widthCm: 29, heightCm: 34.8, feeNaira: 3500, days: 2 },
};

/** A made-up count that is the same every time, with a few nearly and fully gone. */
export function sampleStock(id: string, always: boolean): number {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  if (always) return 12 + (h % 14);
  const roll = h % 100;
  return roll < 4 ? 0 : roll < 14 ? 1 + (h % 5) : 6 + (h % 20);
}

export const categoryFor = (p: Product): string =>
  p.category === 'accessories'
    ? ({ headwear: 'hats', eyewear: 'glasses', bag: 'bags' }[p.asset.kind as string] ?? 'accessories')
    : p.category;

export const chartOf = (p: Product): ChartSize[] =>
  p.sizes.map((s) => ({
    id: s.id,
    label: s.label,
    measurements: s.garment as Record<string, number>,
    ...(s.footLengthMm !== undefined && { footLengthMm: s.footLengthMm }),
  }));

export const stillOf = (productId: string, colorId: string): string => `/assets/garments/${productId}.${colorId}.png`;

/** Writes many rows in one statement. `columns` name both the table's columns and their types. */
export async function insertMany(
  db: Queryable,
  table: string,
  columns: Record<string, string>,
  rows: readonly (readonly unknown[])[],
): Promise<void> {
  const names = Object.keys(columns);
  const size = Math.floor(3000 / names.length);
  for (let at = 0; at < rows.length; at += size) {
    const part = rows.slice(at, at + size);
    const places = part.map((_, r) => `(${names.map((n, c) => `$${r * names.length + c + 1}::${columns[n]}`).join(',')})`);
    await db.query(`insert into ${table} (${names.join(',')}) values ${places.join(',')} on conflict do nothing`, part.flat());
  }
}

/**
 * Stocks an empty shop with this site's own pieces, and adds any that were made
 * since. It only ever adds: what staff changed stays changed.
 */
export async function stockShop(db: Database, wardrobe: Catalog): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query('select pg_advisory_xact_lock($1)', [727_226]);
    const { rows: known } = await tx.query('select 1 from vendors where id = $1', [VENDOR]);
    if (known.length === 0) await openShop(tx);
    const { rows } = await tx.query<{ id: string }>('select id from variants where vendor_id = $1', [VENDOR]);
    const have = new Set(rows.map((r) => r.id));
    const missing = wardrobe.products.filter((p) =>
      p.colorways.some((c) => p.sizes.some((s) => !have.has(variantId({ productId: p.id, colorId: c.id, sizeId: s.id })))),
    );
    if (missing.length > 0) await addProducts(tx, wardrobe, missing);
  });
}

async function openShop(tx: Queryable): Promise<void> {
  await tx.query('insert into vendors (id, name) values ($1, $2)', [VENDOR, 'RackFit']);
  await tx.query('insert into stores (id, vendor_id, name) values ($1, $2, $3)', [STORE, VENDOR, 'RackFit']);
  await insertMany(
    tx,
    'categories',
    { id: 'text', vendor_id: 'text', parent_id: 'text', name: 'text', position: 'integer' },
    CATEGORIES.map(([id, name, parent], i) => [id, VENDOR, parent, name, i]),
  );
  await insertMany(
    tx,
    'delivery_policies',
    {
      id: 'text',
      vendor_id: 'text',
      name: 'text',
      states: 'text[]',
      fee_kobo: 'bigint',
      min_days: 'integer',
      max_days: 'integer',
      position: 'integer',
    },
    POLICIES.map(([id, name, states, naira, min, max], i) => [id, VENDOR, name, states, toKobo(naira), min, max, i]),
  );
}

async function addProducts(tx: Queryable, wardrobe: Catalog, products: readonly Product[]): Promise<void> {
  const place = (p: Product) => wardrobe.products.indexOf(p);
  await insertMany(
    tx,
    'products',
    {
      id: 'text',
      vendor_id: 'text',
      category_id: 'text',
      name: 'text',
      summary: 'text',
      material: 'text',
      stretch: 'text',
      status: 'text',
      size_system: 'text',
      sample: 'boolean',
      source: 'text',
      print_width_cm: 'real',
      print_height_cm: 'real',
      print_sides: 'text[]',
      design_fee_kobo: 'bigint',
      design_days: 'integer',
      position: 'integer',
    },
    products.map((p) => {
      const print = PRINTABLE[p.id];
      return [
        p.id,
        VENDOR,
        categoryFor(p),
        p.name,
        p.summary,
        p.material,
        p.stretch,
        'published',
        p.sizes[0]!.system,
        p.price.placeholder,
        'wardrobe',
        print?.widthCm ?? null,
        print?.heightCm ?? null,
        print ? ['front', 'back'] : [],
        toKobo(print?.feeNaira ?? 0),
        print?.days ?? 0,
        place(p),
      ];
    }),
  );
  await insertMany(
    tx,
    'size_charts',
    { product_id: 'text', version: 'integer', sizes: 'jsonb' },
    products.map((p) => [p.id, 1, JSON.stringify(chartOf(p))]),
  );
  await insertMany(
    tx,
    'product_colors',
    { product_id: 'text', id: 'text', label: 'text', hex: 'text', picture: 'text', position: 'integer' },
    products.flatMap((p) => p.colorways.map((c, i) => [p.id, c.id, c.label, c.hex, stillOf(p.id, c.id), i])),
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
    products.flatMap((p) =>
      p.colorways.flatMap((c, i) =>
        p.sizes.map((s, j) => {
          const ids = { productId: p.id, colorId: c.id, sizeId: s.id };
          const id = variantId(ids);
          // The first thing anyone picks is always there.
          const stock = sampleStock(id, i === 0 && s.id === p.defaultSizeId);
          return [id, VENDOR, p.id, c.id, s.id, s.label, suggestSku(ids), toKobo(p.price.amount), stock, i * 100 + j];
        }),
      ),
    ),
  );
}
