import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { changeLine, readCart } from '@/server/shop/carts';
import { HOLD_MINUTES, placeOrder, retryPayment } from '@/server/shop/checkout';
import { newId } from '@/server/shop/ids';
import { readOrder } from '@/server/shop/orders';
import { makeQuote } from '@/server/shop/quotes';
import { hearFromPaystack, settle } from '@/server/shop/settle';
import { savePolicy } from '@/server/shop/admin/setup';
import { settleByHand } from '@/server/shop/admin/fulfil';
import { SYSTEM } from '@/server/shop/shop';
import { guest, openBench, order, ORIGIN, PERSON, put, setStock, stockOf, TEE, type Bench } from './harness';

let bench: Bench;
let shopper = guest('nobody');
let turn = 0;
beforeAll(async () => {
  bench = await openBench();
}, 60_000);
afterAll(() => bench.shop.db.close());
beforeEach(async () => {
  shopper = guest(`shopper-${turn++}`);
  bench.clock.now = new Date('2027-01-05T08:00:00Z');
  bench.payments.down = false;
  await bench.shop.db.query(`update orders set holds_stock = false where holds_stock`);
  await setStock(bench.shop, TEE, 10);
});

describe('paying for an order', () => {
  it('sells the pieces once, however often the payment is reported', async () => {
    const { shop, payments } = bench;
    await put(shop, shopper, TEE, 2);
    const { order: token, quote } = await order(shop, shopper);
    expect(await stockOf(shop, TEE)).toEqual({ stock: 10, reserved: 2 });
    const reference = payments.succeed();
    const event = new TextEncoder().encode(JSON.stringify({ event: 'charge.success', data: { reference } }));
    // The shopper comes back while the company's message arrives, twice.
    await Promise.all([settle(shop, reference), hearFromPaystack(shop, event, 'a'), settle(shop, reference)]);
    await hearFromPaystack(shop, event, 'a');
    expect(await stockOf(shop, TEE)).toEqual({ stock: 8, reserved: 0 });
    const paid = await readOrder(shop, { token }, false);
    expect(paid).toMatchObject({ paymentStatus: 'paid', status: 'new', totalKobo: quote.totals.totalKobo });
    expect(paid!.events.filter((e) => e.kind === 'paid')).toHaveLength(1);
    expect((await readCart(shop, shopper)).lines).toEqual([]);
  });

  it('does not accept another amount or currency', async () => {
    const { shop, payments } = bench;
    for (const wrong of [{ amountKobo: 100 }, { currency: 'USD' }, { reference: 'somebody-elses' }]) {
      await put(shop, shopper, TEE);
      const { order: token } = await order(shop, shopper);
      await settle(shop, payments.succeed(wrong));
      expect(await readOrder(shop, { token }, false)).toMatchObject({ paymentStatus: 'review', status: 'waiting' });
      expect((await stockOf(shop, TEE)).stock).toBe(10);
    }
  });

  it('leaves a paid order alone when more money comes in for it', async () => {
    const { shop, payments } = bench;
    await put(shop, shopper, TEE);
    const { order: token } = await order(shop, shopper);
    const slow = payments.started.at(-1)!;
    payments.answers.set(slow, { state: 'failed' });
    await settle(shop, slow);
    await retryPayment(shop, token, ORIGIN);
    const other = payments.started.at(-1)!;
    await shop.db.query(`update payments set status = 'started' where reference = $1`, [slow]);
    payments.answers.set(other, { state: 'success' });
    await settle(shop, other);
    payments.answers.set(slow, { state: 'success', amountKobo: 1 });
    await settle(shop, slow);
    const after = await readOrder(shop, { token }, true);
    expect(after).toMatchObject({ paymentStatus: 'paid', status: 'new' });
    expect(after!.events.map((e) => e.kind)).toContain('paid-twice');
    expect((await readOrder(shop, { token }, false))!.events.map((e) => e.kind)).not.toContain('paid-twice');
  });

  it('makes one order from two presses of the button', async () => {
    const { shop } = bench;
    await put(shop, shopper, TEE);
    const quote = await makeQuote(shop, shopper, { state: 'Lagos', deliveryId: null, code: null });
    const input = { quoteId: quote.id, key: newId('key'), ...PERSON };
    const [a, b] = await Promise.all([placeOrder(shop, shopper, input, ORIGIN), placeOrder(shop, shopper, input, ORIGIN)]);
    expect(a.order).toBe(b.order);
    expect((await stockOf(shop, TEE)).reserved).toBe(1);
  });

  it('lets somebody try again after a failed payment, with a new reference', async () => {
    const { shop, payments } = bench;
    await put(shop, shopper, TEE);
    const { order: token } = await order(shop, shopper);
    const first = payments.started.at(-1)!;
    payments.answers.set(first, { state: 'failed' });
    await settle(shop, first);
    expect(await readOrder(shop, { token }, false)).toMatchObject({ paymentStatus: 'failed' });
    await retryPayment(shop, token, ORIGIN);
    const second = payments.succeed();
    expect(second).not.toBe(first);
    await settle(shop, second);
    expect(await readOrder(shop, { token }, false)).toMatchObject({ paymentStatus: 'paid' });
    await expect(retryPayment(shop, token, ORIGIN)).rejects.toMatchObject({ code: 'ORDER_CLOSED' });
  });

  it('puts unpaid pieces back on sale, and flags a payment that comes too late', async () => {
    const { shop, payments, clock } = bench;
    await setStock(shop, TEE, 1);
    await put(shop, shopper, TEE);
    const { order: token } = await order(shop, shopper);
    const late = payments.started.at(-1)!;
    clock.now = new Date(clock.now.getTime() + (HOLD_MINUTES + 1) * 60_000);

    const other = guest(`other-${turn}`);
    await expect(put(shop, other, TEE)).resolves.toMatchObject({ refused: [{ reason: 'It is sold out.' }] });
    await order(shop, shopper).catch(() => undefined);
    await shop.db.query('update orders set holds_stock = false where cart_id is not null and holds_stock');
    await setStock(shop, TEE, 0);

    payments.answers.set(late, { state: 'success' });
    await settle(shop, late);
    const flagged = await readOrder(shop, { token }, true);
    expect(flagged).toMatchObject({ paymentStatus: 'review', status: 'waiting' });
    expect(await stockOf(shop, TEE)).toEqual({ stock: 0, reserved: 0 });

    const decide = (version: number) =>
      settleByHand(shop, SYSTEM, flagged!.id, { decision: 'accept', reason: 'Found one more', version });
    await expect(decide(flagged!.version)).rejects.toMatchObject({ code: 'NOT_ENOUGH_STOCK' });
    await setStock(shop, TEE, 1);
    await decide(flagged!.version);
    expect(await readOrder(shop, { token }, true)).toMatchObject({ paymentStatus: 'paid', status: 'new' });
    expect(await stockOf(shop, TEE)).toEqual({ stock: 0, reserved: 0 });
  });

  it('never sells the last one twice', async () => {
    const { shop } = bench;
    await setStock(shop, TEE, 1);
    const crowd = Array.from({ length: 5 }, (_, i) => guest(`crowd-${turn}-${i}`));
    for (const c of crowd) await put(shop, c, TEE);
    const results = await Promise.allSettled(crowd.map((c) => order(shop, c)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await stockOf(shop, TEE)).toEqual({ stock: 1, reserved: 1 });
  });

  it('says nothing was charged when the payment page is down, and keeps the order for another try', async () => {
    const { shop, payments } = bench;
    await put(shop, shopper, TEE);
    payments.down = true;
    const quote = await makeQuote(shop, shopper, { state: 'Lagos', deliveryId: null, code: null });
    const input = { quoteId: quote.id, key: newId('key'), ...PERSON };
    await expect(placeOrder(shop, shopper, input, ORIGIN)).rejects.toThrow('down');
    payments.down = false;
    const again = await placeOrder(shop, shopper, input, ORIGIN);
    await settle(shop, payments.succeed());
    expect(await readOrder(shop, { token: again.order }, false)).toMatchObject({ paymentStatus: 'paid' });
  });
});

describe('the total', () => {
  it('stops the payment when a price changed after the quote', async () => {
    const { shop } = bench;
    await put(shop, shopper, TEE);
    const quote = await makeQuote(shop, shopper, { state: 'Lagos', deliveryId: null, code: null });
    await shop.db.query('update variants set price_kobo = price_kobo + 100 where id = $1', [TEE]);
    const input = { quoteId: quote.id, key: newId('key'), ...PERSON };
    await expect(placeOrder(shop, shopper, input, ORIGIN)).rejects.toMatchObject({
      code: 'QUOTE_CHANGED',
      detail: { quote: { totals: { totalKobo: quote.totals.totalKobo + 100 } } },
    });
    expect((await stockOf(shop, TEE)).reserved).toBe(0);
    await shop.db.query('update variants set price_kobo = price_kobo - 100 where id = $1', [TEE]);
  });

  it('uses new delivery fees for new quotes and leaves placed orders alone', async () => {
    const { shop } = bench;
    await put(shop, shopper, TEE);
    const { order: token, quote } = await order(shop, shopper);
    const policy = { name: 'Standard', states: ['Lagos' as const], minDays: 2, maxDays: 5, cutoffHour: 14, active: true };
    await savePolicy(shop, SYSTEM, 'lagos-standard', { ...policy, feeKobo: 300_000 });
    const next = await makeQuote(shop, shopper, { state: 'Lagos', deliveryId: 'lagos-standard', code: null });
    expect(next.delivery).toMatchObject({ feeKobo: 300_000, from: '2027-01-07', to: '2027-01-12' });
    expect(await readOrder(shop, { token }, false)).toMatchObject({
      totals: quote.totals,
      delivery: { feeKobo: 250_000 },
      etaFrom: quote.delivery.from,
      etaTo: quote.delivery.to,
    });
    await savePolicy(shop, SYSTEM, 'lagos-standard', { ...policy, minDays: 1, maxDays: 3, feeKobo: 250_000 });
  });

  it('cannot be changed on an order, even by a direct write', async () => {
    const { shop } = bench;
    await put(shop, shopper, TEE);
    await order(shop, shopper);
    await expect(shop.db.query('update orders set total_kobo = 1')).rejects.toThrow('cannot change');
    await expect(shop.db.query('update order_lines set unit_kobo = 1')).rejects.toThrow('cannot change');
  });

  it('takes a code off the pieces and explains one that does not work', async () => {
    const { shop } = bench;
    await shop.db.query(
      `insert into discounts (vendor_id, code, percent, minimum_kobo) values ('rackfit', 'TEN', 10, 0), ('rackfit', 'BIG', 50, 99999999)`,
    );
    await put(shop, shopper, TEE);
    const wish = { state: 'Lagos' as const, deliveryId: null };
    const plain = await makeQuote(shop, shopper, { ...wish, code: null });
    const ten = await makeQuote(shop, shopper, { ...wish, code: 'TEN' });
    expect(ten.totals.discountKobo).toBe(plain.totals.subtotalKobo / 10);
    expect(ten.totals.totalKobo).toBe(plain.totals.totalKobo - ten.totals.discountKobo);
    expect((await makeQuote(shop, shopper, { ...wish, code: 'BIG' })).codeProblem).toMatch('works from');
    expect((await makeQuote(shop, shopper, { ...wish, code: 'NOPE' })).codeProblem).toMatch('not in use');
  });

  it('is blocked by a line that sold out, until it is lowered or removed', async () => {
    const { shop } = bench;
    await put(shop, shopper, TEE, 3);
    await setStock(shop, TEE, 2);
    const cart = await readCart(shop, shopper);
    expect(cart).toMatchObject({ ready: false, lines: [{ problem: 'Only 2 left. Lower the quantity to continue.' }] });
    await expect(makeQuote(shop, shopper, { state: 'Lagos', deliveryId: null, code: null })).rejects.toMatchObject({
      code: 'VARIANT_UNAVAILABLE',
    });
    expect((await changeLine(shop, shopper, cart.lines[0]!.id, 2)).ready).toBe(true);
  });
});
