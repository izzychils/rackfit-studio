import { invalid, no, ok, paged } from '../replies.ts';
import { moveStock, publicOrder } from '../shop/orders.ts';
import { now, shopperOf, state } from '../state.ts';
import type { Ask, Order } from '../types.ts';

const NEXT: Record<Order['status'], Order['status'][]> = {
  processing: ['cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

function show(o: Order) {
  const { name, email, phone } = shopperOf(o.shopper)!;
  return {
    ...publicOrder(o),
    customer: { id: o.shopper, name, email, phone },
    payments: o.payments,
    admin_note: o.admin_note,
    attention: o.attention,
    next_statuses: NEXT[o.status],
  };
}

function change(order: Order, body: Ask['body']): Response | null {
  const status = body['status'] as Order['status'] | undefined;
  if (status) {
    if (!NEXT[order.status].includes(status))
      return no(409, `An order that is ${order.status} cannot be ${status}.`, { code: 'WRONG_STATUS' });
    const restock = (body['restock'] as boolean | undefined) ?? order.status !== 'shipped';
    if (status === 'cancelled') {
      if (order.status !== 'processing')
        order.attention = 'Cancelled after payment. Refund it in Paystack, then write it down here.';
      Object.assign(order, { cancel_reason: 'admin', pay_before: null });
      if (restock) moveStock(order, 1);
    }
    Object.assign(order, { status, [`${status}_at`]: now() });
  }
  if ('admin_note' in body) order.admin_note = String(body['admin_note']) || null;
  if (body['attention_resolved']) order.attention = null;
  return null;
}

export function orders(ask: Ask): Response | null {
  if (!ask.path.startsWith('/orders')) return null;
  const [, , id, act] = ask.path.split('/');
  if (!id) {
    const text = ask.query.get('search')?.toLowerCase() ?? '';
    const status = ask.query.get('status');
    const counts = Object.fromEntries(Object.keys(NEXT).map((s) => [s, state.orders.filter((o) => o.status === s).length]));
    const found = state.orders
      .map(show)
      .filter((o) => !status || o.status === status)
      .filter((o) => ask.query.get('needs_attention') !== 'true' || o.attention)
      .filter((o) => [o.order_number, o.customer.name, o.customer.email].join(' ').toLowerCase().includes(text));
    return paged('Orders retrieved.', 'orders', found, ask.query, { counts });
  }
  const order = state.orders.find((o) => o.id === id);
  if (!order) return no(404, 'Order not found.');
  if (act === 'refund') {
    if (String(ask.body['note']).length < 3) return invalid({ note: 'Say why in at least 3 characters.' });
    const total = order.subtotal + order.delivery_fee;
    Object.assign(order, { refund_amount: Number(ask.body['amount'] ?? total), refunded_at: now(), attention: null });
  } else if (ask.method === 'PATCH') {
    const refused = change(order, ask.body);
    if (refused) return refused;
  }
  return ok('Order retrieved.', show(order));
}
