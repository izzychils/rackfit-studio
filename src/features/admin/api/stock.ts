import { z } from 'zod';
import { listIn } from '@/domain/wire';
import { adminCall, id, ignored, json, query } from './client';

/** How many are left of each colour in each size. */
const gridSchema = z.object({ stock: z.record(z.string(), z.record(z.string(), z.number())) }).transform((r) => r.stock);
export type StockGrid = z.output<typeof gridSchema>;

const text = z.string().nullish();
const lowSchema = z
  .object({
    product_id: z.string(),
    product_name: text,
    colour_id: z.string(),
    colour_label: text,
    size_id: z.string(),
    size_label: text,
    quantity: z.number().optional(),
    in_stock: z.number().optional(),
  })
  .transform((r) => ({
    productId: r.product_id,
    name: r.product_name ?? null,
    colorId: r.colour_id,
    color: r.colour_label ?? null,
    sizeId: r.size_id,
    size: r.size_label ?? null,
    left: r.quantity ?? r.in_stock ?? null,
  }));
export type LowRow = z.output<typeof lowSchema>;

const path = (product: string) => `/products/${id(product)}/stock`;

export interface StockCell {
  colour_id: string;
  size_id: string;
}

export const stock = {
  of: (product: string) => adminCall(path(product), {}, gridSchema),
  /** Exact numbers, after a count. What is not listed stays as it is. */
  set: (product: string, items: readonly (StockCell & { quantity: number })[]) =>
    adminCall(path(product), json('PUT', { items }), ignored),
  /** Adds to whatever is there, so it is safe while people are buying. */
  adjust: (product: string, body: StockCell & { change: number }) =>
    adminCall(`${path(product)}/adjust`, json('POST', body), ignored),
  low: (at_most: number) => adminCall(`/stock/low${query({ at_most })}`, {}, listIn(lowSchema)),
};
