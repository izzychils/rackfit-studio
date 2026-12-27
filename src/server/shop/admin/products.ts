import type { z } from 'zod';
import type {
  AdminProduct,
  ChartSize,
  createProductSchema,
  ProductDetail,
  productInputSchema,
  productStatusSchema,
  VariantRow,
} from '../../../domain/shop/contract/admin.ts';
import type { PrintSide } from '../../../domain/shop/contract/design.ts';
import { ShopError } from '../../../domain/shop/errors.ts';
import { suggestSku, variantId } from '../../../domain/shop/variant.ts';
import { record } from '../audit.ts';
import { insertMany } from '../seed.ts';
import type { Actor, Shop, Tx } from '../shop.ts';

type Input = z.output<typeof productInputSchema>;
/** Whether this site has a 3D shape for a product. */
export type HasShape = (id: string) => boolean;

export const VARIANT = `select v.id, v.product_id as "productId", p.name as product, c.label as color, v.color_id as "colorId",
  v.size_label as size, v.size_id as "sizeId", v.sku, v.price_kobo as "priceKobo", v.stock, v.reserved, v.active, v.version
  from variants v join products p on p.id = v.product_id
  join product_colors c on c.product_id = v.product_id and c.id = v.color_id`;

export async function listProducts(
  shop: Shop,
  hasShape: HasShape,
  { status, text, category }: { status: string; text: string; category: string },
): Promise<AdminProduct[]> {
  const { rows } = await shop.db.query<Omit<AdminProduct, 'shaped'>>(
    `select p.id, p.name, p.category_id as "categoryId", c.name as category, p.status, p.sample, p.version,
      (select picture from product_colors where product_id = p.id order by position limit 1) as picture,
      (select count(*)::int from product_colors where product_id = p.id) as colors,
      count(v.id)::int as variants, coalesce(sum(v.stock), 0)::int as stock, coalesce(sum(v.stock - v.reserved), 0)::int as available,
      coalesce(min(v.price_kobo), 0) as "priceFromKobo", coalesce(max(v.price_kobo), 0) as "priceToKobo"
     from products p join categories c on c.id = p.category_id left join variants v on v.product_id = p.id and v.active
     where p.vendor_id = $1 and ($2 = 'all' or p.status = $2) and ($3 = 'all' or c.id = $3 or c.parent_id = $3)
      and ($4 = '' or p.name ilike '%' || $4 || '%' or p.id ilike '%' || $4 || '%')
     group by p.id, c.name order by p.position, p.created_at, p.id`,
    [shop.vendorId, status, category, text.trim().replace(/[%_\\]/g, '\\$&')],
  );
  return rows.map((r) => ({ ...r, shaped: hasShape(r.id) }));
}

interface Row {
  name: string;
  summary: string;
  material: string;
  stretch: Input['stretch'];
  categoryId: string;
  sizeSystem: Input['sizeSystem'];
  measurementType: Input['measurementType'];
  status: ProductDetail['status'];
  version: number;
  chartVersion: number;
  sizes: ChartSize[];
  sides: PrintSide[];
  widthCm: number | null;
  heightCm: number | null;
  feeKobo: number;
  days: number;
}

/** What still stops a piece from being sold. Empty means it can be published. */
function missingFrom(row: Row, colors: { picture: string | null }[], variants: VariantRow[]): string[] {
  const active = variants.filter((v) => v.active);
  return [
    ...(row.summary ? [] : ['a description']),
    ...(row.material ? [] : ['the material']),
    ...(colors.every((c) => c.picture) ? [] : ['a picture for every colour']),
    ...(active.length > 0 ? [] : ['at least one variant on sale']),
    ...(active.every((v) => v.priceKobo > 0) ? [] : ['a price for every variant']),
    ...(active.some((v) => v.stock > 0) ? [] : ['some stock']),
  ];
}

export async function readProduct(shop: Shop, hasShape: HasShape, id: string): Promise<ProductDetail> {
  const { rows } = await shop.db.query<Row>(
    `select p.name, p.summary, p.material, p.stretch, p.category_id as "categoryId", p.size_system as "sizeSystem",
      p.measurement_type as "measurementType", p.status, p.version, p.size_chart_version as "chartVersion", s.sizes, p.print_sides as sides,
      p.print_width_cm as "widthCm", p.print_height_cm as "heightCm", p.design_fee_kobo as "feeKobo", p.design_days as days
     from products p join size_charts s on s.product_id = p.id and s.version = p.size_chart_version where p.id = $1 and p.vendor_id = $2`,
    [id, shop.vendorId],
  );
  const row = rows[0];
  if (!row) throw new ShopError('NOT_FOUND');
  const [colors, variants] = await Promise.all([
    shop.db.query<Input['colors'][number]>(
      'select id, label, hex, picture from product_colors where product_id = $1 order by position',
      [id],
    ),
    shop.db.query<VariantRow>(`${VARIANT} where v.product_id = $1 order by v.position, v.id`, [id]),
  ]);
  const { sides, widthCm, heightCm, feeKobo, days, chartVersion, ...rest } = row;
  return {
    ...rest,
    id,
    chartVersion,
    colors: colors.rows,
    priceKobo: variants.rows[0]?.priceKobo ?? 0,
    design: { sides, widthCm, heightCm, feeKobo, days },
    shaped: hasShape(id),
    variants: variants.rows,
    missing: missingFrom(row, colors.rows, variants.rows),
  };
}

const values = (p: Input) => [
  p.categoryId,
  p.name,
  p.summary,
  p.material,
  p.stretch,
  p.sizeSystem,
  p.measurementType,
  p.design.sides.length ? p.design.widthCm : null,
  p.design.sides.length ? p.design.heightCm : null,
  p.design.sides,
  p.design.feeKobo,
  p.design.days,
];

async function requireCategory(shop: Shop, tx: Tx, id: string): Promise<void> {
  const { rows } = await tx.query('select 1 from categories where id = $1 and vendor_id = $2', [id, shop.vendorId]);
  if (rows.length === 0)
    throw new ShopError('INVALID_REQUEST', { fields: [{ field: 'categoryId', message: 'Choose a category.' }] });
}

/** Every colour in every size. Ones that already exist keep their price and stock. */
async function fillVariants(shop: Shop, tx: Tx, id: string, p: Input): Promise<void> {
  for (const [i, c] of p.colors.entries())
    await tx.query(
      `insert into product_colors (product_id, id, label, hex, picture, position) values ($1, $2, $3, $4, $5, $6)
       on conflict (product_id, id) do update set label = excluded.label, hex = excluded.hex, picture = excluded.picture, position = excluded.position`,
      [id, c.id, c.label, c.hex, c.picture, i],
    );
  const wanted = p.colors.flatMap((c, i) =>
    p.sizes.map((s, j) => ({ ids: { productId: id, colorId: c.id, sizeId: s.id }, label: s.label, at: i * 100 + j })),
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
      position: 'integer',
    },
    wanted.map(({ ids, label, at }) => [
      variantId(ids),
      shop.vendorId,
      id,
      ids.colorId,
      ids.sizeId,
      label,
      suggestSku(ids),
      p.priceKobo,
      at,
    ]),
  );
  for (const s of p.sizes)
    await tx.query('update variants set size_label = $3 where product_id = $1 and size_id = $2', [id, s.id, s.label]);
  // A colour or size that was taken off the form stops selling. Old orders still point at it, so it stays on record.
  await tx.query('update variants set active = false where product_id = $1 and not (id = any($2::text[]))', [
    id,
    wanted.map((w) => variantId(w.ids)),
  ]);
}

export async function createProduct(shop: Shop, actor: Actor, input: z.output<typeof createProductSchema>): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await requireCategory(shop, tx, input.categoryId);
    const { count } = await tx.query(
      `insert into products (id, vendor_id, category_id, name, summary, material, stretch, size_system, measurement_type,
        print_width_cm, print_height_cm, print_sides, design_fee_kobo, design_days, position)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::text[], $13, $14, 2000) on conflict (id) do nothing`,
      [input.id, shop.vendorId, ...values(input)],
    );
    if (count === 0)
      throw new ShopError('NAME_TAKEN', { fields: [{ field: 'id', message: 'Another piece already uses this web name.' }] });
    await tx.query('insert into size_charts (product_id, version, sizes) values ($1, 1, $2::jsonb)', [
      input.id,
      JSON.stringify(input.sizes),
    ]);
    await fillVariants(shop, tx, input.id, input);
    await record(tx, shop.vendorId, actor, { action: 'Product created', entity: 'product', entityId: input.id });
  });
}

export async function updateProduct(shop: Shop, actor: Actor, id: string, input: Input & { version: number }): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await requireCategory(shop, tx, input.categoryId);
    const { rows } = await tx.query<{ version: number; chart: number; sizes: ChartSize[] }>(
      `select p.version, p.size_chart_version as chart, s.sizes from products p
       join size_charts s on s.product_id = p.id and s.version = p.size_chart_version where p.id = $1 and p.vendor_id = $2 for update of p`,
      [id, shop.vendorId],
    );
    const before = rows[0];
    if (!before) throw new ShopError('NOT_FOUND');
    if (before.version !== input.version) throw new ShopError('CHANGED_MEANWHILE');
    // A new chart is a new version. Old orders keep pointing at the one they were sold with.
    const chart = JSON.stringify(before.sizes) === JSON.stringify(input.sizes) ? before.chart : before.chart + 1;
    if (chart !== before.chart)
      await tx.query('insert into size_charts (product_id, version, sizes) values ($1, $2, $3::jsonb)', [
        id,
        chart,
        JSON.stringify(input.sizes),
      ]);
    await tx.query(
      `update products set category_id = $3, name = $4, summary = $5, material = $6, stretch = $7, size_system = $8, measurement_type = $9,
        print_width_cm = $10, print_height_cm = $11, print_sides = $12::text[], design_fee_kobo = $13, design_days = $14,
        size_chart_version = $15, version = version + 1, updated_at = now() where id = $1 and vendor_id = $2`,
      [id, shop.vendorId, ...values(input), chart],
    );
    await fillVariants(shop, tx, id, input);
    await record(tx, shop.vendorId, actor, { action: 'Product changed', entity: 'product', entityId: id });
  });
  shop.onCatalogueChange();
}

export async function setProductStatus(
  shop: Shop,
  actor: Actor,
  hasShape: HasShape,
  id: string,
  { status, version }: z.output<typeof productStatusSchema>,
): Promise<void> {
  if (status === 'published') {
    const { missing } = await readProduct(shop, hasShape, id);
    if (missing.length > 0)
      throw new ShopError('NOT_READY', { message: `Before this can be published it needs ${missing.join(', ')}.` });
  }
  await shop.db.transaction(async (tx) => {
    const { count } = await tx.query(
      'update products set status = $3, version = version + 1, updated_at = now() where id = $1 and vendor_id = $2 and version = $4',
      [id, shop.vendorId, status, version],
    );
    if (count === 0) throw new ShopError('CHANGED_MEANWHILE');
    const action = { published: 'Product published', draft: 'Product taken offline', archived: 'Product archived' }[status];
    await record(tx, shop.vendorId, actor, { action, entity: 'product', entityId: id });
  });
  shop.onCatalogueChange();
}
