import type { Database } from '../db/types.ts';
import type { PaymentCheck, PaymentProvider, PaymentRequest } from './types.ts';

/**
 * Stands in while no payment company is connected. It shows a page of our own
 * with "pay" and "decline" buttons, so the whole journey can be tried. No money
 * moves, and the order, the receipt and the dashboard all say so.
 */
export class PracticeProvider implements PaymentProvider {
  readonly id = 'practice';
  readonly mode = 'practice';
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async start({ reference }: PaymentRequest): Promise<string> {
    return `/checkout/practice?reference=${encodeURIComponent(reference)}`;
  }

  async check(reference: string): Promise<PaymentCheck> {
    const { rows } = await this.#db.query<{ outcome: string | null; amountKobo: number; currency: string }>(
      'select outcome, amount_kobo as "amountKobo", currency from payments where reference = $1',
      [reference],
    );
    const { outcome = null, amountKobo = 0, currency = '' } = rows[0] ?? {};
    return { state: outcome === 'pay' ? 'success' : outcome ? 'failed' : 'open', reference, amountKobo, currency };
  }

  signed(): boolean {
    return false;
  }
}
