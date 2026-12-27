import { z } from 'zod';
import { listIn, oneIn } from '../wire.ts';
import { addressWireSchema } from './account.ts';

/** Placed, paid, on its way, arrived. Only the payment company can make an order paid. */
export const ORDER_STATUSES = ['processing', 'paid', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  processing: 'Not paid yet',
  paid: 'Paid',
  shipped: 'On its way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const at = z
  .string()
  .nullish()
  .transform((v) => v ?? null);

/** The fields every order has. The dashboard's orders add to these. */
export const orderFields = z.object({
  id: z.string(),
  order_number: z.string(),
  status: z.enum(ORDER_STATUSES),
  is_paid: z.boolean(),
  items: z.array(
    z
      .object({
        product_id: z.string(),
        product_name: z.string(),
        colour_id: z.string(),
        colour_label: z.string(),
        size_label: z.string(),
        picture_url: z.string().nullable(),
        unit_price: z.number(),
        quantity: z.number().int(),
      })
      .transform((i) => ({
        productId: i.product_id,
        name: i.product_name,
        colorId: i.colour_id,
        color: i.colour_label,
        size: i.size_label,
        picture: i.picture_url,
        unitPrice: i.unit_price,
        quantity: i.quantity,
      })),
  ),
  currency: z.string().length(3),
  subtotal: z.number(),
  delivery_fee: z.number(),
  total: z.number(),
  delivery_address: addressWireSchema,
  customer_note: z.string().nullish(),
  pay_before: at,
  cancel_reason: z.string().nullish(),
  refunded: z.boolean().default(false),
  refund_amount: z.number().nullish(),
  created_at: z.string(),
  paid_at: at,
  shipped_at: at,
  delivered_at: at,
  cancelled_at: at,
  refunded_at: at,
});

export const toOrder = (o: z.output<typeof orderFields>) => ({
  id: o.id,
  number: o.order_number,
  status: o.status,
  paid: o.is_paid,
  lines: o.items,
  currency: o.currency,
  subtotal: o.subtotal,
  deliveryFee: o.delivery_fee,
  total: o.total,
  address: o.delivery_address,
  note: o.customer_note ?? '',
  /** The pieces are set aside until then. */
  payBefore: o.pay_before,
  cancelReason: o.cancel_reason ?? null,
  /** What was given back, or null when nothing was. */
  refund: o.refunded ? (o.refund_amount ?? o.total) : null,
  createdAt: o.created_at,
  paidAt: o.paid_at,
  shippedAt: o.shipped_at,
  deliveredAt: o.delivered_at,
  cancelledAt: o.cancelled_at,
  refundedAt: o.refunded_at,
});
export const orderSchema = orderFields.transform(toOrder);
export type Order = z.output<typeof orderSchema>;
export type OrderLine = Order['lines'][number];

export const ordersSchema = listIn(orderSchema);
export const oneOrderSchema = oneIn('order', orderSchema);

const paymentSchema = z.object({ reference: z.string(), authorization_url: z.url({ protocol: /^https?$/ }) });

/** `payment` is null when the payment company was down. The order still stands, and can be paid from its page. */
export const placedSchema = z
  .object({ order: orderSchema, payment: paymentSchema.nullable() })
  .transform(({ order, payment }) => ({ order, payAt: payment?.authorization_url ?? null }));
export const paymentStartSchema = z.object({ payment: paymentSchema }).transform(({ payment }) => payment.authorization_url);

export const verifiedSchema = z
  .object({ payment_status: z.enum(['success', 'failed', 'pending']), order: orderSchema })
  .transform((v) => ({ payment: v.payment_status, order: v.order }));
export type Verified = z.output<typeof verifiedSchema>;
