import { NIGERIAN_STATES } from '@/domain/shop/states';
import { read, reply } from '@/server/shop/http';

/** Whether the shop can take a payment, and what kind. */
export const GET = read(async ({ shop }) =>
  reply({ payments: shop.payments?.mode ?? 'off', temporary: shop.db.keeps === 'temporary', states: [...NIGERIAN_STATES] }),
);
