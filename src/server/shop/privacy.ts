import type { Order, OrderSummary } from '../../domain/shop/contract/order.ts';

const hide = (text: string, keep: number): string => `${text.slice(0, keep)}${'•'.repeat(5)}`;

/** Demo staff can be anybody, so they never see who a real order belongs to. */
export const maskSummary = <T extends OrderSummary>(order: T): T => ({ ...order, name: hide(order.name, 1) });

export const maskOrder = (order: Order): Order => ({
  ...maskSummary(order),
  email: `${hide(order.email, 1)}@${hide('', 0)}`,
  phone: hide(order.phone, 4),
  address: { ...order.address, street: hide('', 0), city: hide('', 0), note: '' },
  lines: order.lines.map((l) => ({ ...l, artwork: [] })),
});
