import { z } from 'zod';
import { colorwaySchema, productFields, type Colorway, type Product } from '@/domain/catalog/schema';
import { paginationSchema } from '@/domain/wire';
import { adminCall, id, ignored, json, query } from './client';

/** Products travel in the shape of the shop's own catalogue, with a few fields only the dashboard sees. */

const colourSchema = z.object({
  ...colorwaySchema.shape,
  variantId: z.string(),
  /** What photo try-on dresses the shopper in. */
  garmentImageUrl: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  sortOrder: z.number().default(0),
});
export type AdminColour = z.output<typeof colourSchema>;

const { stock: _stock, ...listed } = productFields;
export const adminProductSchema = z.object({
  ...listed,
  colorways: z.array(colourSchema),
  isActive: z.boolean(),
  sortOrder: z.number().default(0),
});
export type AdminProduct = z.output<typeof adminProductSchema>;

/** Strict, unlike other lists: a product left out here would look missing, and the import would write over it. */
const pageSchema = z
  .object({ products: z.array(adminProductSchema), pagination: paginationSchema })
  .transform(({ products: items, pagination }) => ({ items, total: pagination.total, pages: pagination.pages }));
const importedSchema = z.object({ created: z.array(z.string()), updated: z.array(z.string()) });

/** What the API lets an admin change on the product itself. Null clears a field that can be empty. */
export type ProductDraft = Omit<AdminProduct, 'id' | 'colorways' | 'compareSizeIds'> & {
  compareSizeIds?: Product['compareSizeIds'] | null;
};
export type ColourDraft = Pick<Colorway, 'id' | 'label' | 'hex' | 'trimHex' | 'available'>;
export type NewProduct = Pick<AdminProduct, 'id'> & ProductDraft & { colorways: readonly ColourDraft[] };

export interface ProductQuery {
  page: number;
  page_size: number;
  search?: string | undefined;
  is_active?: boolean | undefined;
}

const one = (product: string) => `/products/${id(product)}`;
const colour = (product: string, colourway: string) => `${one(product)}/colourways/${id(colourway)}`;

export const products = {
  list: (q: ProductQuery) => adminCall(`/products${query(q)}`, {}, pageSchema),
  get: (product: string) => adminCall(one(product), {}, adminProductSchema),
  create: (body: NewProduct) => adminCall('/products', json('POST', body), ignored),
  /** Makes new ones and replaces the ones it knows. All of them, or none. */
  import: (list: readonly object[]) => adminCall('/products/import', json('POST', { products: list }), importedSchema),
  update: (product: string, body: Partial<ProductDraft>) => adminCall(one(product), json('PATCH', body), ignored),
  remove: (product: string) => adminCall(one(product), { method: 'DELETE' }, ignored),
};

/** One picture is what photo try-on uses. The other is what the shop shows for a colour it has no render of. */
export type PictureKind = 'garment-image' | 'picture';

export const colourways = {
  add: (product: string, body: ColourDraft) => adminCall(`${one(product)}/colourways`, json('POST', body), ignored),
  update: (product: string, colourway: string, body: Partial<ColourDraft>) =>
    adminCall(colour(product, colourway), json('PATCH', body), ignored),
  remove: (product: string, colourway: string) => adminCall(colour(product, colourway), { method: 'DELETE' }, ignored),
  /** The browser writes the content type, because only it knows the boundary. */
  upload: (product: string, colourway: string, kind: PictureKind, file: Blob, name: string) => {
    const body = new FormData();
    body.set('file', file, name);
    return adminCall(`${colour(product, colourway)}/${kind}`, { method: 'POST', body }, ignored);
  },
  removePicture: (product: string, colourway: string, kind: PictureKind) =>
    adminCall(`${colour(product, colourway)}/${kind}`, { method: 'DELETE' }, ignored),
};
