import { z } from 'zod';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '../order-status.ts';
import { addressSchema } from './account.ts';
import { totalsSchema } from './checkout.ts';

export const orderLineSchema = z.object({
  id: z.string(),
  productId: z.string(),
  sku: z.string(),
  name: z.string(),
  color: z.string(),
  size: z.string(),
  material: z.string(),
  picture: z.string().nullable(),
  quantity: z.number(),
  unitKobo: z.number(),
  designId: z.string().nullable(),
  designFeeKobo: z.number(),
  /** Signed links to what has to be printed. Staff only. */
  artwork: z.array(z.object({ side: z.string(), url: z.string() })).default([]),
});

export const orderEventSchema = z.object({
  id: z.number(),
  kind: z.string(),
  message: z.string(),
  actor: z.string(),
  at: z.string(),
});

export const orderSummarySchema = z.object({
  id: z.string(),
  number: z.string(),
  token: z.string().nullable(),
  name: z.string(),
  totalKobo: z.number(),
  currency: z.string(),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  status: z.enum(ORDER_STATUSES),
  practice: z.boolean(),
  pieces: z.number(),
  pictures: z.array(z.string()),
  createdAt: z.string(),
  etaFrom: z.string(),
  etaTo: z.string(),
});
export type OrderSummary = z.infer<typeof orderSummarySchema>;

export const orderSchema = orderSummarySchema.extend({
  email: z.string(),
  phone: z.string(),
  address: addressSchema,
  delivery: z.object({ name: z.string(), feeKobo: z.number() }),
  code: z.string().nullable(),
  tax: z.object({ basisPoints: z.number(), included: z.boolean() }),
  totals: totalsSchema,
  lines: z.array(orderLineSchema),
  events: z.array(orderEventSchema),
  /** While a payment is open, the pieces are held until then. */
  heldUntil: z.string().nullable(),
  paidAt: z.string().nullable(),
  version: z.number(),
  support: z.object({ email: z.string(), phone: z.string() }),
});
export type Order = z.infer<typeof orderSchema>;
