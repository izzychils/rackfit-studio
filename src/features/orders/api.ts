import type { Address } from '@/domain/shop/account';
import { oneOrderSchema, ordersSchema, paymentStartSchema, placedSchema, verifiedSchema } from '@/domain/shop/order';
import { nothing, shop } from '@/lib/shop-api';

interface NewOrder {
  address: Address;
  /** Said only when there is something to say. The order gives it back as customer_note. */
  note?: string;
  /** The total on the page. The shop refuses if it has changed since. */
  expected_total: number;
  /** One per checkout, so pressing twice is one order. */
  idempotency_key: string;
}

const at = (id: string) => `/orders/${encodeURIComponent(id)}`;

export const orderApi = {
  place: (body: NewOrder) => shop('/orders', placedSchema, { method: 'POST', body, repeatable: true }),
  list: () => shop('/orders', ordersSchema),
  read: (id: string) => shop(at(id), oneOrderSchema),
  /** Where to pay for an order that is still waiting. */
  pay: (id: string) => shop(`${at(id)}/pay`, paymentStartSchema, { method: 'POST' }),
  cancel: (id: string) => shop(`${at(id)}/cancel`, nothing, { method: 'POST' }),
  /** Asks the shop, never the address, whether a payment went through. */
  verify: (reference: string) =>
    shop('/payments/verify', verifiedSchema, { method: 'POST', body: { reference }, repeatable: true }),
};
