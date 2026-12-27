import { z, type ZodType } from 'zod';
import {
  addedSchema,
  cartSchema,
  checkoutInfoSchema,
  orderSchema,
  paymentStartSchema,
  quoteSchema,
  shelfSchema,
  stockSchema,
  type AddLines,
  type PayRequest,
  type QuoteRequest,
} from '@/domain/shop/contract';
import { callApi } from '@/lib/api';

const SHOP = '/api/shop';

/** One call to this shop's own server. Signed in or not, the cookie travels with it. */
export const callShop = <T>(
  path: string,
  schema: ZodType<T>,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
) =>
  callApi(
    `${SHOP}${path}`,
    body === undefined
      ? { method }
      : body instanceof FormData
        ? { method, body }
        : { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } },
    schema,
  );

/** For replies that only say "done". */
export const nothing = z.unknown();

const line = (id: string) => `/cart/lines/${encodeURIComponent(id)}`;

export const cartApi = {
  read: () => callShop('/cart', cartSchema),
  add: (body: AddLines) => callShop('/cart/lines', addedSchema, { method: 'POST', body }),
  change: (id: string, quantity: number) => callShop(line(id), cartSchema, { method: 'PATCH', body: { quantity } }),
  remove: (id: string) => callShop(line(id), cartSchema, { method: 'DELETE' }),
  stock: () => callShop('/stock', stockSchema),
  shelf: (productId: string) => callShop(`/products/${encodeURIComponent(productId)}`, shelfSchema),
};

export const checkoutApi = {
  info: () => callShop('/checkout', checkoutInfoSchema),
  quote: (body: QuoteRequest) => callShop('/checkout/quote', quoteSchema, { method: 'POST', body }),
  pay: (body: PayRequest) => callShop('/checkout/pay', paymentStartSchema, { method: 'POST', body }),
  order: (token: string) => callShop(`/orders/${encodeURIComponent(token)}`, orderSchema),
  retry: (token: string) => callShop(`/orders/${encodeURIComponent(token)}/pay`, paymentStartSchema, { method: 'POST' }),
};

/** A new one for every press, and the same one for every retry of that press. */
export const newKey = (): string =>
  // randomUUID only exists on https, and phones are often tested over plain http.
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
