import { describe, expect, it } from 'vitest';
import { lookbookSchema } from '@/domain/design/contract';
import { signedInSchema } from '@/domain/shop/account';
import { cartSchema } from '@/domain/shop/cart';
import { ordersSchema, paymentStartSchema, placedSchema, verifiedSchema, type Order } from '@/domain/shop/order';
import { headlineFor, historyOf } from '@/features/orders/words';
import { loginSchema } from '@/features/admin/api/people';
import { statsSchema, tryOnSchema } from '@/features/admin/api/try-ons';

/** The replies printed in the API guides, read the way the site reads them. */

const address = { name: 'Ada Obi', phone: '+2348031234567', street: '1 Test Close', city: 'Ikeja', state: 'Lagos' };
const order = {
  id: '0193-order',
  order_number: 'RF-261227-10001',
  status: 'processing',
  is_paid: false,
  items: [
    {
      product_id: 'halo-bomber',
      product_name: 'Halo Bomber',
      colour_id: 'lilac',
      colour_label: 'Lilac',
      size_label: 'M',
      picture_url: null,
      unit_price: 45000,
      quantity: 2,
    },
  ],
  currency: 'NGN',
  subtotal: 90000,
  delivery_fee: 2500,
  total: 92500,
  delivery_address: address,
  customer_note: null,
  pay_before: '2026-12-27T11:00:00+00:00',
  cancel_reason: null,
  refunded: false,
  refund_amount: null,
  created_at: '2026-12-27T10:00:00+00:00',
  paid_at: null,
  shipped_at: null,
  delivered_at: null,
  cancelled_at: null,
  refunded_at: null,
};
const payment = { reference: 'RF-abc', authorization_url: 'https://checkout.paystack.com/abc', access_code: 'abc' };

describe('the shop guide', () => {
  it('reads the reply to signing in, and keeps no token from it', () => {
    const customer = {
      id: '0193',
      name: 'Ada Obi',
      display_name: 'Ada',
      email: 'ada@example.com',
      phone: null,
      email_verified: true,
      default_address: null,
      created_at: '2026-12-27T10:00:00+00:00',
    };
    const read = signedInSchema.parse({
      access_token: 'secret-a',
      refresh_token: 'secret-b',
      token_type: 'bearer',
      expires_in: 900,
      customer,
    });
    expect(read).toMatchObject({ name: 'Ada Obi', email: 'ada@example.com' });
    expect(JSON.stringify(read)).not.toContain('secret');
  });

  it('reads the cart, with the reason a line cannot be bought', () => {
    const line = {
      id: '0193',
      product_id: 'halo-bomber',
      product_name: 'Halo Bomber',
      colour_id: 'lilac',
      colour_label: 'Lilac',
      size_id: 'm',
      size_label: 'M',
      picture_url: null,
      unit_price: 45000.0,
      quantity: 2,
      line_total: 90000.0,
      in_stock: 5,
      problem: null,
    };
    const cart = { items: [line], count: 2, currency: 'NGN', subtotal: 90000, delivery_fee: 2500, total: 92500 };
    expect(cartSchema.parse({ ...cart, can_check_out: true })).toMatchObject({ total: 92500, deliveryFee: 2500, ready: true });
    const stuck = cartSchema.parse({
      ...cart,
      items: [{ ...line, line_total: null, problem: { code: 'SOLD_OUT', message: 'It is sold out.' } }],
      can_check_out: false,
    });
    expect(stuck).toMatchObject({ ready: false, lines: [{ problem: 'It is sold out.' }] });
  });

  it('goes to pay when there is somewhere to pay, and keeps the order when there is not', () => {
    expect(placedSchema.parse({ order, payment }).payAt).toBe(payment.authorization_url);
    expect(placedSchema.parse({ order, payment: null })).toMatchObject({ payAt: null, order: { number: 'RF-261227-10001' } });
    expect(paymentStartSchema.parse({ payment })).toBe(payment.authorization_url);
    // Never somewhere that only looks like an address.
    expect(paymentStartSchema.safeParse({ payment: { ...payment, authorization_url: 'javascript:alert(1)' } }).success).toBe(
      false,
    );
  });

  it('reads orders bare or under a name, and leaves out only the one it cannot read', () => {
    expect(ordersSchema.parse([order])).toHaveLength(1);
    expect(ordersSchema.parse({ orders: [order, { ...order, status: 'teleported' }] })).toHaveLength(1);
    expect(ordersSchema.parse({ orders: [] })).toEqual([]);
    // Nothing readable is a fault, and must not pass for an empty list.
    expect(ordersSchema.safeParse({ orders: [{ id: 1 }] }).success).toBe(false);
    expect(ordersSchema.safeParse({ message: 'hm' }).success).toBe(false);
  });

  it('reads a page of the lookbook', () => {
    const design = {
      id: '0193',
      title: 'Slow sun club',
      description: null,
      colour_id: 'chalk',
      front_url: 'https://res.cloudinary.com/a/front.png',
      back_url: null,
      preview_url: 'https://res.cloudinary.com/a/preview.png',
      variant_id: 'design.0193',
      designer: 'Ada',
      likes: 12,
      try_ons: 40,
      liked: false,
      published_at: '2026-12-27T10:00:00+00:00',
    };
    const pagination = { page: 1, page_size: 24, total: 30, total_pages: 2 };
    expect(lookbookSchema.parse({ designs: [design], pagination })).toMatchObject({
      total: 30,
      pages: 2,
      items: [{ title: 'Slow sun club', designer: 'Ada', likes: 12 }],
    });
  });
});

describe('what an order says', () => {
  const read = (change: object): Order =>
    verifiedSchema.parse({ payment_status: 'success', order: { ...order, ...change } }).order;

  it('never calls an order paid before the shop does', () => {
    expect(headlineFor(read({})).title).toBe('Waiting for your payment');
    expect(headlineFor(read({ status: 'paid', is_paid: true })).title).toBe('Thank you, it is paid for');
  });

  it('tells a late payment from one that never came', () => {
    const late = { status: 'cancelled', cancel_reason: 'unpaid' };
    expect(headlineFor(read(late)).text).toMatch(/not paid for within an hour/);
    expect(headlineFor(read({ ...late, is_paid: true })).text).toMatch(/be in touch about your money/);
  });

  it('lists what happened, newest first', () => {
    const steps = historyOf(
      read({ status: 'shipped', paid_at: '2026-12-27T10:05:00+00:00', shipped_at: '2026-12-28T09:00:00+00:00' }),
    );
    expect(steps.map((s) => s.text)).toEqual(['We sent it', 'Your payment came in', 'You placed the order']);
  });
});

describe('the dashboard guide', () => {
  it('reads the reply to signing in', () => {
    const admin = {
      id: '0193f1d2',
      email: 'someone@example.com',
      first_name: 'Some',
      last_name: 'One',
      is_super_admin: true,
      is_active: true,
      last_login: '2026-12-22T06:30:00.000000+00:00',
      created_at: '2026-12-20T10:00:00.000000+00:00',
      updated_at: '2026-12-22T06:30:00.000000+00:00',
    };
    const reply = { access_token: 'a', refresh_token: 'b', token_type: 'bearer', expires_in: 3600, admin };
    expect(loginSchema.parse(reply).admin.is_super_admin).toBe(true);
  });

  it('reads the try-on log and its numbers', () => {
    expect(
      tryOnSchema.parse({
        id: '1b0f6a4e-6c1c-4a35-9a0e-0d7b5f0c9a11',
        variant_id: 'halo-bomber.lilac',
        title: 'Halo Bomber, Lilac',
        status: 'failed',
        failure_code: 'GENERATION_FAILED',
        simulated: false,
        refunded: true,
        created_at: '2026-12-22T06:50:00.000000+00:00',
        finished_at: '2026-12-22T06:50:41.000000+00:00',
        duration_seconds: 41.0,
      }),
    ).toMatchObject({ failure_code: 'GENERATION_FAILED', refunded: true });

    const spent = { credits_spent: 12, credits_returned: 2, credits_used: 10 };
    const counted = { started: 12, ready: 9, failed: 3, timed_out: 1, ...spent };
    expect(
      statsSchema.parse({
        days: 7,
        generated_at: '2026-12-22T07:30:00.000000+00:00',
        series: [{ date: '2026-12-22', pending: 0, simulated: 0, ...counted }],
        totals: counted,
        failures_by_code: { GENERATION_FAILED: 2, TIMED_OUT: 1 },
        speed: { finished: 9, average_seconds: 38.4, within_target_share: 0.778, target_seconds: 45 },
        today: { global_used: 12, global_limit: 35, mode: 'live' },
      }).totals.credits_used,
    ).toBe(10);
  });
});
