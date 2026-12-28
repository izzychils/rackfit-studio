import { z } from 'zod';
import { orderFields, toOrder, type OrderStatus } from '@/domain/shop/order';
import { pageOf } from '@/domain/wire';
import { adminCall, id, ignored, json, query } from './client';

/** An order as its customer sees it, and what only the shop should know. */
const text = z
  .string()
  .nullish()
  .transform((v) => v ?? null);

const adminOrderSchema = orderFields
  .extend({
    customer: z.object({ name: text, email: text, phone: text }).nullish(),
    payments: z
      .array(z.object({ reference: z.string(), amount: z.number().nullish(), status: text, paid_at: text, created_at: text }))
      .default([]),
    admin_note: text,
    /** Set when a person has to decide something. */
    attention: text,
    next_statuses: z.array(z.string()).default([]),
  })
  .transform((o) => ({
    ...toOrder(o),
    customer: o.customer ?? null,
    payments: o.payments.map((p) => ({
      reference: p.reference,
      amount: p.amount ?? null,
      status: p.status,
      at: p.paid_at ?? p.created_at,
    })),
    adminNote: o.admin_note ?? '',
    attention: o.attention,
    next: o.next_statuses,
  }));
export type AdminOrder = z.output<typeof adminOrderSchema>;

const bookSchema = pageOf(adminOrderSchema).and(z.object({ counts: z.record(z.string(), z.number()).default({}) }));

export interface OrderQuery {
  page: number;
  status?: OrderStatus | undefined;
  search?: string | undefined;
  needs_attention?: true | undefined;
}

interface OrderChange {
  status?: string;
  admin_note?: string;
  /** Only when cancelling: whether the pieces go back on sale. */
  restock?: boolean;
  attention_resolved?: true;
}

export const orders = {
  list: (q: OrderQuery) => adminCall(`/orders${query(q)}`, {}, bookSchema),
  get: (order: string) =>
    adminCall(
      `/orders/${id(order)}`,
      {},
      // One order may come under its name or on its own.
      z.union([z.object({ order: adminOrderSchema }).transform((r) => r.order), adminOrderSchema]),
    ),
  change: (order: string, body: OrderChange) => adminCall(`/orders/${id(order)}`, json('PATCH', body), ignored),
  /** Writes down a refund that was made at Paystack, and why. It moves no money. */
  refund: (order: string, body: { amount: number; note: string }) =>
    adminCall(`/orders/${id(order)}/refund`, json('POST', body), ignored),
};
