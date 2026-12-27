import { z } from 'zod';

/** One colour of one piece in one size: the thing that is counted, sold and put in a cart. */
export interface VariantIds {
  productId: string;
  colorId: string;
  sizeId: string;
}
export const variantKey = ({ productId, colorId, sizeId }: VariantIds): string => `${productId}.${colorId}.${sizeId}`;

export const MAX_QUANTITY = 20;

const lineSchema = z
  .object({
    id: z.string(),
    product_id: z.string(),
    product_name: z.string(),
    colour_id: z.string(),
    colour_label: z.string(),
    size_id: z.string(),
    size_label: z.string(),
    /** Null for our own pieces, which have a picture on this site. */
    picture_url: z.string().nullable(),
    unit_price: z.number().nullable(),
    quantity: z.number().int(),
    line_total: z.number().nullable(),
    in_stock: z.number().nullish(),
    problem: z.object({ code: z.string(), message: z.string() }).nullish(),
  })
  .transform((l) => ({
    id: l.id,
    productId: l.product_id,
    name: l.product_name,
    colorId: l.colour_id,
    color: l.colour_label,
    sizeId: l.size_id,
    size: l.size_label,
    picture: l.picture_url,
    unitPrice: l.unit_price,
    quantity: l.quantity,
    total: l.line_total,
    left: l.in_stock ?? null,
    /** Why this line cannot be bought any more. It is not added up. */
    problem: l.problem?.message ?? null,
  }));
export type CartLine = z.output<typeof lineSchema>;

/** Every cart reply is the whole cart, already added up. */
export const cartSchema = z
  .object({
    items: z.array(lineSchema),
    count: z.number(),
    currency: z.string().length(3),
    subtotal: z.number(),
    /** Null until the shop has set one. Nothing can be ordered before that. */
    delivery_fee: z.number().nullable(),
    total: z.number().nullable(),
    can_check_out: z.boolean(),
  })
  .transform((c) => ({
    lines: c.items,
    count: c.count,
    currency: c.currency,
    subtotal: c.subtotal,
    deliveryFee: c.delivery_fee,
    total: c.total ?? c.subtotal,
    ready: c.can_check_out,
  }));
export type Cart = z.output<typeof cartSchema>;

/** For an account that has just signed out, or never signed in. */
export const EMPTY_CART: Cart = { lines: [], count: 0, currency: 'NGN', subtotal: 0, deliveryFee: null, total: 0, ready: false };
