import { createHmac } from 'node:crypto';

/** Made up for these tests. Paystack never sees it. */
export const PAYSTACK_KEY = 'sk_test_stand_in_only';

interface Payment {
  reference: string;
  amount: number;
  currency: string;
  back: string;
  status: 'ongoing' | 'success' | 'failed' | 'abandoned';
}

const payments = new Map<string, Payment>();
const json = (body: unknown, status = 200) => Response.json(body, { status });
const to = (location: string) => new Response(null, { status: 303, headers: { location } });

/** The message Paystack sends on its own, signed the way Paystack signs it. */
async function tellShop({ reference, amount, currency, back }: Payment, times: number): Promise<number[]> {
  const body = JSON.stringify({ event: 'charge.success', data: { reference, amount, currency, status: 'success' } });
  const signature = createHmac('sha512', PAYSTACK_KEY).update(body).digest('hex');
  const url = new URL('/api/shop/webhooks/paystack', back);
  const send = () => fetch(url, { method: 'POST', body, headers: { 'x-paystack-signature': signature } });
  return Promise.all(Array.from({ length: times }, async () => (await send()).status));
}

/**
 * The two calls the shop makes to Paystack, and a page that stands where theirs
 * would be. `?lies=1` on "pay" reports a smaller amount than was asked for.
 */
export async function paystack(request: Request, path: string, query: URLSearchParams): Promise<Response | null> {
  if (path.startsWith('/transaction/')) {
    if (request.headers.get('authorization') !== `Bearer ${PAYSTACK_KEY}`)
      return json({ status: false, message: 'Invalid key' }, 401);
    if (path === '/transaction/initialize' && request.method === 'POST') {
      const { reference, amount, currency, callback_url: back } = (await request.json()) as Record<string, string>;
      if (!reference || !amount || !currency || !back || payments.has(reference))
        return json({ status: false, message: 'Duplicate Transaction Reference' }, 400);
      payments.set(reference, { reference, amount: Number(amount), currency, back, status: 'ongoing' });
      const authorization_url = `${new URL(request.url).origin}/paystack/pay?reference=${encodeURIComponent(reference)}`;
      return json({
        status: true,
        message: 'Authorization URL created',
        data: { authorization_url, access_code: 'x', reference },
      });
    }
    const payment = payments.get(decodeURIComponent(path.replace('/transaction/verify/', '')));
    if (!payment) return json({ status: false, message: 'Transaction reference not found' }, 404);
    const { back: _, ...data } = payment;
    return json({ status: true, message: 'Verification successful', data });
  }

  const payment = payments.get(query.get('reference') ?? '');
  if (!payment) return null;
  const link = (what: string, label: string) =>
    `<p><a href="/paystack/${what}${what.includes('?') ? '&' : '?'}reference=${encodeURIComponent(payment.reference)}">${label}</a></p>`;
  switch (path) {
    case '/pay':
      return new Response(
        `<!doctype html><title>Stand-in for Paystack</title><h1>${payment.currency} ${payment.amount / 100}</h1>` +
          link('done', 'Pay') +
          link('done?lies=1', 'Pay less than asked') +
          link('fail', 'Decline the card') +
          link('cancel', 'Close the page'),
        { headers: { 'content-type': 'text/html; charset=utf-8' } },
      );
    case '/done': {
      payment.status = 'success';
      if (query.has('lies')) payment.amount = 100;
      const answers = await tellShop(payment, 2);
      if (answers.some((status) => status !== 200)) return json({ answers }, 500);
      return to(payment.back);
    }
    case '/fail':
    case '/cancel':
      payment.status = path === '/fail' ? 'failed' : 'abandoned';
      return to(payment.back);
    default:
      return null;
  }
}
