import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { PaystackProvider } from '@/server/payments/paystack';

const KEY = 'sk_test_not_a_real_key';
const REQUEST = {
  reference: 'ref-1',
  email: 'ada@example.com',
  amountKobo: 6_850_000,
  currency: 'NGN',
  returnUrl: 'https://shop.test/back',
  orderNumber: 'RF-1',
};

function make(status: number, body: unknown) {
  const ask = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  return { ask, paystack: new PaystackProvider({ secretKey: KEY, fetch: ask as unknown as typeof fetch }) };
}
const verified = (data: object) => ({
  status: true,
  data: { status: 'success', reference: 'ref-1', amount: 100, currency: 'NGN', ...data },
});

describe('the Paystack connection', () => {
  it('asks for a payment page with the amount in kobo, and the key only in the header', async () => {
    const { ask, paystack } = make(200, {
      status: true,
      data: { authorization_url: 'https://checkout.paystack.com/abc', reference: 'ref-1' },
    });
    expect(await paystack.start(REQUEST)).toBe('https://checkout.paystack.com/abc');
    const [url, init] = ask.mock.calls[0]!;
    expect(url).toBe('https://api.paystack.co/transaction/initialize');
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${KEY}`);
    expect(JSON.parse(String(init.body))).toMatchObject({ amount: '6850000', currency: 'NGN', reference: 'ref-1' });
    expect(`${url}${String(init.body)}`).not.toContain(KEY);
  });

  it.each([
    ['success', 'success'],
    ['ongoing', 'open'],
    ['pending', 'open'],
    ['abandoned', 'failed'],
    ['failed', 'failed'],
    ['reversed', 'failed'],
  ])('reads a payment that is "%s" as %s', async (status, state) => {
    const { paystack } = make(200, verified({ status }));
    expect(await paystack.check('ref-1')).toEqual({ state, reference: 'ref-1', amountKobo: 100, currency: 'NGN' });
  });

  it('never takes a broken or refused answer as paid, and keeps the key out of the error', async () => {
    for (const [status, body] of [
      [500, {}],
      [401, { status: false, message: KEY }],
      [200, { status: true, data: { status: 'success' } }],
      [200, 'nonsense'],
    ] as const) {
      const { paystack } = make(status, body);
      const error = await paystack.check('ref-1').catch((e: Error) => e);
      expect(error).toMatchObject({ code: 'PAYMENT_UNAVAILABLE' });
      expect(String((error as Error).cause)).not.toContain(KEY);
    }
  });

  it('refuses a page for another reference', async () => {
    const { paystack } = make(200, { status: true, data: { authorization_url: 'https://x.test/a', reference: 'other' } });
    await expect(paystack.start(REQUEST)).rejects.toMatchObject({ code: 'PAYMENT_UNAVAILABLE' });
  });

  it('believes a message only with the right signature over the very same bytes', () => {
    const { paystack } = make(200, {});
    const body = new TextEncoder().encode('{"event":"charge.success"}');
    const signature = createHmac('sha512', KEY).update(body).digest('hex');
    expect(paystack.signed(body, signature)).toBe(true);
    expect(paystack.signed(new TextEncoder().encode('{"event":"charge.success" }'), signature)).toBe(false);
    expect(paystack.signed(body, createHmac('sha512', 'other').update(body).digest('hex'))).toBe(false);
    expect(paystack.signed(body, 'short')).toBe(false);
    expect(paystack.signed(body, null)).toBe(false);
  });

  it('knows a test key from a live one', () => {
    expect(new PaystackProvider({ secretKey: KEY }).mode).toBe('test');
    expect(new PaystackProvider({ secretKey: 'sk_live_not_a_real_key' }).mode).toBe('live');
  });
});
