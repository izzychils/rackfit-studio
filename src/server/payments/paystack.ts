import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ShopError } from '../../domain/shop/errors.ts';
import type { PaymentCheck, PaymentProvider, PaymentRequest } from './types.ts';

const PATIENCE_MS = 12_000;

const startReply = z.object({ status: z.literal(true), data: z.object({ authorization_url: z.url(), reference: z.string() }) });
const checkReply = z.object({
  status: z.literal(true),
  data: z.object({ status: z.string(), reference: z.string(), amount: z.number().int(), currency: z.string() }),
});

/** Still being paid, as opposed to over and done with. */
const OPEN = new Set(['ongoing', 'pending', 'processing', 'queued']);

interface Options {
  secretKey: string;
  baseUrl?: string | undefined;
  fetch?: typeof fetch;
}

/**
 * Paystack's hosted page. Card details are typed there and never reach this
 * site. Errors carry a status code only, so no key or detail lands in a log.
 */
export class PaystackProvider implements PaymentProvider {
  readonly id = 'paystack';
  readonly mode: 'live' | 'test';
  readonly #key: string;
  readonly #base: string;
  readonly #fetch: typeof fetch;

  constructor({ secretKey, baseUrl = 'https://api.paystack.co', fetch: ask = fetch }: Options) {
    this.#key = secretKey;
    this.#base = baseUrl.replace(/\/$/, '');
    this.#fetch = ask;
    this.mode = secretKey.startsWith('sk_live_') ? 'live' : 'test';
  }

  async #ask(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await this.#fetch(`${this.#base}${path}`, {
        ...init,
        headers: { authorization: `Bearer ${this.#key}`, 'content-type': 'application/json' },
        signal: AbortSignal.timeout(PATIENCE_MS),
        cache: 'no-store',
      });
    } catch (error) {
      throw new ShopError('PAYMENT_UNAVAILABLE', { cause: new Error(`paystack: ${(error as Error).name}`) });
    }
    if (!response.ok) throw new ShopError('PAYMENT_UNAVAILABLE', { cause: new Error(`paystack answered ${response.status}`) });
    return response.json().catch(() => null);
  }

  async start({ email, amountKobo, currency, reference, returnUrl, orderNumber }: PaymentRequest): Promise<string> {
    const reply = startReply.safeParse(
      await this.#ask('/transaction/initialize', {
        method: 'POST',
        body: JSON.stringify({
          email,
          amount: String(amountKobo),
          currency,
          reference,
          callback_url: returnUrl,
          metadata: { order: orderNumber, cancel_action: returnUrl },
        }),
      }),
    );
    if (!reply.success || reply.data.data.reference !== reference)
      throw new ShopError('PAYMENT_UNAVAILABLE', { cause: new Error('paystack: unexpected reply to initialize') });
    return reply.data.data.authorization_url;
  }

  async check(reference: string): Promise<PaymentCheck> {
    const reply = checkReply.safeParse(await this.#ask(`/transaction/verify/${encodeURIComponent(reference)}`));
    if (!reply.success) throw new ShopError('PAYMENT_UNAVAILABLE', { cause: new Error('paystack: unexpected reply to verify') });
    const { status, amount, currency, reference: theirs } = reply.data.data;
    return {
      state: status === 'success' ? 'success' : OPEN.has(status) ? 'open' : 'failed',
      reference: theirs,
      amountKobo: amount,
      currency,
    };
  }

  signed(body: Uint8Array, signature: string | null): boolean {
    if (!signature) return false;
    const expected = Buffer.from(createHmac('sha512', this.#key).update(body).digest('hex'));
    const actual = Buffer.from(signature);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
}
