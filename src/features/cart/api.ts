import { cartSchema, type VariantIds } from '@/domain/shop/cart';
import { shop } from '@/lib/shop-api';

const item = (id: string) => `/cart/items/${encodeURIComponent(id)}`;

/** Every reply is the whole cart. */
export const cartApi = {
  read: () => shop('/cart', cartSchema),
  add: ({ productId, colorId, sizeId }: VariantIds, quantity: number) =>
    shop('/cart/items', cartSchema, {
      method: 'POST',
      body: { product_id: productId, colour_id: colorId, size_id: sizeId, quantity },
    }),
  change: (id: string, quantity: number) => shop(item(id), cartSchema, { method: 'PATCH', body: { quantity } }),
  remove: (id: string) => shop(item(id), cartSchema, { method: 'DELETE' }),
};
