import { randomUUID } from 'node:crypto';
import { ok, refuse, signInFirst } from '../replies.ts';
import { leftOf, productOf, state } from '../state.ts';
import type { Ask, Picked, Shopper } from '../types.ts';
import { asking } from './accounts.ts';

/** What is wrong with buying this many, going by what the shop says right now. */
export function problemWith({ product_id, colour_id, size_id }: Picked, quantity: number) {
  const product = productOf(product_id);
  const colour = product?.colorways.find((c) => c.id === colour_id);
  const size = product?.sizes.find((s) => s.id === size_id);
  if (!product?.isActive || !colour?.available || !size || size.available === false)
    return { code: 'UNAVAILABLE', message: 'This is not for sale any more.' };
  if (product.price.currency !== 'NGN') return { code: 'NOT_PRICED', message: 'This has no price in naira yet.' };
  const left = leftOf(product_id, colour_id, size_id);
  if (left === 0) return { code: 'SOLD_OUT', message: 'This has just sold out.' };
  return left < quantity ? { code: 'NOT_ENOUGH', message: `Only ${left} left.` } : null;
}

export function cartOf(shopper: Shopper) {
  const items = shopper.cart.map((line) => {
    const product = productOf(line.product_id);
    const colour = product?.colorways.find((c) => c.id === line.colour_id);
    const unit_price = product?.price.amount ?? null;
    return {
      ...line,
      product_name: product?.name ?? line.product_id,
      colour_label: colour?.label ?? line.colour_id,
      size_label: product?.sizes.find((s) => s.id === line.size_id)?.label ?? line.size_id,
      picture_url: colour?.picture ?? null,
      unit_price,
      line_total: unit_price === null ? null : unit_price * line.quantity,
      in_stock: leftOf(line.product_id, line.colour_id, line.size_id),
      problem: problemWith(line, line.quantity),
    };
  });
  const good = items.filter((i) => !i.problem);
  const subtotal = good.reduce((sum, i) => sum + (i.line_total ?? 0), 0);
  const { delivery_fee } = state.settings;
  return {
    items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    currency: 'NGN',
    subtotal,
    delivery_fee,
    total: delivery_fee === null ? null : subtotal + delivery_fee,
    can_check_out: items.length > 0 && good.length === items.length && delivery_fee !== null,
  };
}

/** The cart. Every reply is the whole of it. */
export function cart(ask: Ask): Response | null {
  const { path, method, body } = ask;
  if (!path.startsWith('/cart')) return null;
  const me = asking(ask);
  if (!me) return signInFirst();
  const id = path.split('/')[3];
  const whole = (status = 200) => ok('Cart retrieved.', cartOf(me), status);
  if (path === '/cart') {
    if (method === 'DELETE') me.cart = [];
    return whole();
  }
  if (!id) {
    const wanted = body as unknown as Picked & { quantity: number };
    const there = me.cart.find(
      (l) => l.product_id === wanted.product_id && l.colour_id === wanted.colour_id && l.size_id === wanted.size_id,
    );
    const quantity = (there?.quantity ?? 0) + wanted.quantity;
    const problem = problemWith(wanted, quantity);
    if (problem)
      return refuse(409, problem.code, problem.message, {
        in_stock: leftOf(wanted.product_id, wanted.colour_id, wanted.size_id),
      });
    if (there) there.quantity = quantity;
    else me.cart.push({ ...wanted, id: randomUUID() });
    return whole(201);
  }
  const line = me.cart.find((l) => l.id === id);
  if (!line) return refuse(404, 'NOT_FOUND', 'That is not in your cart.');
  if (method === 'DELETE') me.cart = me.cart.filter((l) => l !== line);
  else {
    const problem = problemWith(line, Number(body['quantity']));
    if (problem)
      return refuse(409, problem.code, problem.message, { in_stock: leftOf(line.product_id, line.colour_id, line.size_id) });
    line.quantity = Number(body['quantity']);
  }
  return whole();
}
