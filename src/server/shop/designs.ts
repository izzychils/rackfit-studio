import type { DesignDocument, Printing, PrintSide, SavedDesign } from '../../domain/shop/contract/design.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import { isInside } from '../../domain/shop/placement.ts';
import { newId } from './ids.ts';
import { savePicture } from './media.ts';
import type { Shop } from './shop.ts';

interface NewDesign {
  /** The cart or person it belongs to. Nobody else can order it or see it. */
  owner: string;
  productId: string;
  parentId: string | null;
  document: DesignDocument;
  artwork: Partial<Record<PrintSide, Uint8Array>>;
  preview: Uint8Array | null;
}

/** The size of the printable area, the sides, the fee and the days it takes. Staff set all of it. */
export async function printingOf(shop: Shop, productId: string): Promise<Printing | null> {
  const { rows } = await shop.db.query<Printing>(
    `select print_width_cm as "widthCm", print_height_cm as "heightCm", print_sides as sides, design_fee_kobo as "feeKobo",
     design_days as days from products where id = $1 and vendor_id = $2 and status = 'published'
     and print_width_cm > 0 and print_height_cm > 0`,
    [productId, shop.vendorId],
  );
  return rows[0] ?? null;
}

/** Saves one version of a design. Versions are never changed, so an order always shows what was agreed. */
export async function saveDesign(shop: Shop, input: NewDesign): Promise<SavedDesign> {
  const printing = await printingOf(shop, input.productId);
  if (!printing) throw new ShopError('DESIGN_NOT_OFFERED');
  const area = { widthCm: printing.widthCm, heightCm: printing.heightCm };
  const sides = Object.entries(input.document.sides) as [PrintSide, NonNullable<DesignDocument['sides'][PrintSide]>][];
  for (const [side, { marks }] of sides) {
    if (!printing.sides.includes(side)) throw new ShopError('DESIGN_NOT_OFFERED', { message: `We cannot print on the ${side}.` });
    if (!marks.every((m) => isInside(m, area))) throw new ShopError('OUTSIDE_PRINT_AREA');
    if (!input.artwork[side]) throw new ShopError('INVALID_REQUEST', { message: `The artwork for the ${side} did not arrive.` });
  }

  const parent = input.parentId
    ? await shop.db.query<{ revision: number }>('select revision from designs where id = $1 and owner = $2', [
        input.parentId,
        input.owner,
      ])
    : null;
  const revision = (parent?.rows[0]?.revision ?? 0) + 1;
  const document: DesignDocument = { areaVersion: 1, sides: {} };
  for (const [side, { marks }] of sides)
    document.sides[side] = { marks, artworkId: await savePicture(shop, 'artwork', input.owner, input.artwork[side]!) };
  const previewId = input.preview ? await savePicture(shop, 'preview', input.owner, input.preview) : null;
  const id = newId('dsn');
  await shop.db.query(
    `insert into designs (id, vendor_id, owner, product_id, revision, parent_id, document, preview_id)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
    [
      id,
      shop.vendorId,
      input.owner,
      input.productId,
      revision,
      revision > 1 ? input.parentId : null,
      JSON.stringify(document),
      previewId,
    ],
  );
  return {
    id,
    productId: input.productId,
    revision,
    feeKobo: printing.feeKobo,
    makingDays: printing.days,
    preview: previewId && shop.links.link(previewId, shop.now()),
  };
}
