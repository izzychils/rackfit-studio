import { randomInt, randomUUID } from 'node:crypto';
import { NIGERIAN_STATES } from '../../../src/domain/shop/states.ts';
import { invalid, ok, refuse, signInFirst } from '../replies.ts';
import { now, state } from '../state.ts';
import type { Address, Ask, Order, Payment, Shopper } from '../types.ts';
import { asking } from './accounts.ts';
import { cartOf } from './cart.ts';

/** The shop's own address, which the payment page sends people back to. */
const SITE = process.env['STAND_IN_SITE'] ?? 'http://localhost:3000';
const HOUR = 3_600_000;

/** What a customer may know about their order. */
export const publicOrder = ({
  key: _key,
  shopper: _shopper,
  payments,
  admin_note: _note,
  attention: _attention,
  ...o
}: Order) => ({
  ...o,
  is_paid: payments.some((p) => p.status === 'success'),
  currency: 'NGN',
  total: o.subtotal + o.delivery_fee,
  refunded: o.refunded_at !== null,
});

/** Takes the pieces off the shelf, or puts them back. */
export function moveStock(order: Pick<Order, 'items'>, direction: 1 | -1): void {
  for (const { product_id, colour_id, size_id, quantity } of order.items) {
    const sizes = state.stock[product_id]?.[colour_id];
    if (sizes) sizes[size_id] = (sizes[size_id] ?? 0) + direction * quantity;
  }
}

function startPayment(order: Order, host: string) {
  const payment: Payment = {
    reference: `RF-${randomUUID().slice(0, 12)}`,
    amount: order.subtotal + order.delivery_fee,
    status: 'pending',
    created_at: now(),
    paid_at: null,
  };
  order.payments.push(payment);
  return { reference: payment.reference, access_code: 'stand-in', authorization_url: `${host}/pay/${payment.reference}` };
}

function place(me: Shopper, ask: Ask, host: string): Response {
  const again = state.orders.find((o) => o.shopper === me.id && o.key === ask.body['idempotency_key']);
  if (again) return ok('Order placed.', { order: publicOrder(again), payment: startPayment(again, host) }, 201);
  const cart = cartOf(me);
  const address = ask.body['address'] as Address;
  if (!(NIGERIAN_STATES as readonly string[]).includes(address?.state)) return invalid({ 'address.state': 'Choose a state.' });
  if (cart.items.length === 0) return refuse(409, 'CART_EMPTY', 'Your cart is empty.');
  if (cart.delivery_fee === null || cart.total === null) return refuse(503, 'CHECKOUT_CLOSED', 'Checkout is not open yet.');
  if (!cart.can_check_out) return refuse(409, 'CART_CHANGED', 'Something in your cart has changed. Have a look at it first.');
  if (cart.total !== ask.body['expected_total'])
    return refuse(409, 'PRICE_CHANGED', 'The total has changed since you opened this page.', { total: cart.total });
  const day = now().slice(2, 10).replaceAll('-', '');
  const order: Order = {
    id: randomUUID(),
    key: String(ask.body['idempotency_key']),
    shopper: me.id,
    order_number: `RF-${day}-${randomInt(10_000, 100_000)}`,
    status: 'processing',
    items: cart.items.map(({ id: _id, in_stock: _left, problem: _problem, ...i }) => ({
      ...i,
      unit_price: i.unit_price!,
      line_total: i.line_total!,
    })),
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    delivery_address: address,
    customer_note: (ask.body['customer_note'] as string | undefined) ?? null,
    pay_before: new Date(Date.now() + HOUR).toISOString(),
    cancel_reason: null,
    refund_amount: null,
    created_at: now(),
    paid_at: null,
    shipped_at: null,
    delivered_at: null,
    cancelled_at: null,
    refunded_at: null,
    payments: [],
    admin_note: null,
    attention: null,
  };
  moveStock(order, -1);
  me.cart = [];
  state.orders.unshift(order);
  return ok('Order placed.', { order: publicOrder(order), payment: startPayment(order, host) }, 201);
}

/** Orders, and asking whether one was paid for. */
export function orders(ask: Ask, host: string): Response | null {
  const { path, method } = ask;
  if (!path.startsWith('/orders') && path !== '/payments/verify') return null;
  const me = asking(ask);
  if (!me) return signInFirst();
  const mine = state.orders.filter((o) => o.shopper === me.id);
  if (path === '/payments/verify') {
    const order = mine.find((o) => o.payments.some((p) => p.reference === ask.body['reference']));
    if (!order) return refuse(404, 'NOT_FOUND', 'We do not know that payment.');
    const { status } = order.payments.find((p) => p.reference === ask.body['reference'])!;
    return ok('Payment checked.', { payment_status: status, order: publicOrder(order) });
  }
  if (path === '/orders')
    return method === 'POST' ? place(me, ask, host) : ok('Orders retrieved.', { orders: mine.map(publicOrder) });
  const [, , id, act] = path.split('/');
  const order = mine.find((o) => o.id === id);
  if (!order) return refuse(404, 'NOT_FOUND', 'Order not found.');
  if (!act) return ok('Order retrieved.', publicOrder(order));
  if (order.status !== 'processing') return refuse(409, 'WRONG_STATUS', 'This order cannot be changed any more.');
  if (act === 'pay') return ok('Payment started.', { payment: startPayment(order, host) });
  Object.assign(order, { status: 'cancelled', cancel_reason: 'customer', cancelled_at: now(), pay_before: null });
  moveStock(order, 1);
  return ok('Order cancelled.', publicOrder(order));
}

/** Plays the payment company: one page with two buttons, which sends people back to the shop. */
export function payPage(path: string): Response | null {
  const [, , reference, answer] = path.split('/');
  const order = state.orders.find((o) => o.payments.some((p) => p.reference === reference));
  const payment = order?.payments.find((p) => p.reference === reference);
  if (!order || !payment) return null;
  if (!answer)
    return new Response(
      `<!doctype html><html lang="en"><title>Pretend payment</title><h1>Pretend payment of ₦${payment.amount}</h1>
       <p><a href="/pay/${reference}/success">Pretend it was paid</a></p>
       <p><a href="/pay/${reference}/failed">Pretend the card was declined</a></p></html>`,
      { headers: { 'content-type': 'text/html; charset=utf-8' } },
    );
  payment.status = answer === 'success' ? 'success' : 'failed';
  if (answer === 'success') {
    payment.paid_at = now();
    Object.assign(order, { status: 'paid', paid_at: now(), pay_before: null });
  }
  return Response.redirect(`${SITE}/payment/verify?trxref=${reference}&reference=${reference}`, 302);
}
