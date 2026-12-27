import { z } from 'zod';

export const MAX_QUANTITY = 20;
const quantity = z.number().int().min(1).max(MAX_QUANTITY);
const variant = z.string().min(3).max(200);

export const addLinesSchema = z.object({
  lines: z
    .array(z.object({ variantId: variant, designId: z.string().max(60).default(''), quantity: quantity.default(1) }))
    .min(1)
    .max(20),
  /**
   * `add` puts more in. `ensure` only makes sure each piece is there, which is
   * what "add this outfit" means when it is pressed twice.
   */
  how: z.enum(['add', 'ensure']).default('add'),
  /** The same key never counts twice, so a retry after a dropped connection is safe. */
  key: z.string().min(8).max(80),
});
export type AddLines = z.input<typeof addLinesSchema>;

export const changeLineSchema = z.object({ quantity: z.number().int().min(0).max(MAX_QUANTITY) });

export const cartLineSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  productId: z.string(),
  colorId: z.string(),
  sizeId: z.string(),
  sku: z.string(),
  name: z.string(),
  color: z.string(),
  size: z.string(),
  material: z.string(),
  picture: z.string().nullable(),
  quantity: z.number(),
  unitKobo: z.number(),
  design: z.object({ id: z.string(), revision: z.number(), feeKobo: z.number(), preview: z.string().nullable() }).nullable(),
  /** How many can be bought right now. */
  left: z.number(),
  /** Set when this line stops the whole cart from being paid for. */
  problem: z.string().nullable(),
});
export type CartLine = z.infer<typeof cartLineSchema>;

export const cartSchema = z.object({
  version: z.number(),
  lines: z.array(cartLineSchema),
  count: z.number(),
  subtotalKobo: z.number(),
  customisationKobo: z.number(),
  ready: z.boolean(),
  /** True when the browser holds a cart the server no longer knows. */
  forgotten: z.boolean(),
});
export type Cart = z.infer<typeof cartSchema>;

export const addedSchema = z.object({
  cart: cartSchema,
  /** Pieces that could not go in, with the reason. */
  refused: z.array(z.object({ variantId: z.string(), name: z.string(), reason: z.string() })),
});
export type Added = z.infer<typeof addedSchema>;

/** How many of each piece are left. Only those that are nearly or fully gone are listed. */
export const stockSchema = z.object({ left: z.record(z.string(), z.number()) });

/** One piece as it hangs in the shop: its size chart, and what every colour and size costs. */
export const shelfSchema = z.object({
  sizes: z.array(z.object({ id: z.string(), label: z.string(), measurements: z.record(z.string(), z.number()) })),
  variants: z.array(
    z.object({ id: z.string(), colorId: z.string(), sizeId: z.string(), priceKobo: z.number(), left: z.number() }),
  ),
});
export type Shelf = z.infer<typeof shelfSchema>;
