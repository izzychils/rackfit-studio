import { wardrobe } from '@/content';
import type { NigerianState } from '@/domain/shop/states';
import { openEmbedded } from '@/server/db/embedded';
import { migrate } from '@/server/db/migrate';
import type { Database } from '@/server/db/types';
import { silentLogger } from '@/server/log';
import type { PaymentCheck, PaymentProvider } from '@/server/payments/types';
import { addLines, type Holder } from '@/server/shop/carts';
import { placeOrder } from '@/server/shop/checkout';
import { hashToken, LinkSigner, newId } from '@/server/shop/ids';
import { makeQuote } from '@/server/shop/quotes';
import { stockShop } from '@/server/shop/seed';
import { VENDOR, type Shop } from '@/server/shop/shop';

export const TEE = 'anchor-tee.chalk.m';
export const ORIGIN = 'https://shop.test';

/** A payment company that says whatever the test tells it to. */
export class FakePayments implements PaymentProvider {
  readonly id = 'paystack';
  readonly mode = 'test';
  answers = new Map<string, Partial<PaymentCheck>>();
  started: string[] = [];
  amounts = new Map<string, number>();
  down = false;
  checks = 0;

  async start({ reference, amountKobo }: Parameters<PaymentProvider['start']>[0]): Promise<string> {
    if (this.down) throw new Error('down');
    this.started.push(reference);
    this.amounts.set(reference, amountKobo);
    return `https://pay.test/${reference}`;
  }
  async check(reference: string): Promise<PaymentCheck> {
    this.checks++;
    return {
      state: 'open',
      reference,
      amountKobo: this.amounts.get(reference) ?? 0,
      currency: 'NGN',
      ...this.answers.get(reference),
    };
  }
  signed(): boolean {
    return true;
  }
  /** The reference of the newest payment, now marked as paid. */
  succeed(change: Partial<PaymentCheck> = {}): string {
    const reference = this.started.at(-1)!;
    this.answers.set(reference, { state: 'success', ...change });
    return reference;
  }
}

export interface Bench {
  shop: Shop;
  payments: FakePayments;
  clock: { now: Date };
}

export async function openBench(): Promise<Bench> {
  const db: Database = await openEmbedded(null);
  await migrate(db);
  await stockShop(db, wardrobe);
  const payments = new FakePayments();
  // A Tuesday morning in Lagos.
  const clock = { now: new Date('2027-01-05T08:00:00Z') };
  const shop: Shop = {
    db,
    now: () => clock.now,
    log: silentLogger,
    links: new LinkSigner('test'),
    payments,
    vendorId: VENDOR,
    onCatalogueChange: () => undefined,
  };
  return { shop, payments, clock };
}

export const guest = (token: string): Holder => ({ userId: null, token });
export const ownerOf = (h: Holder): string => h.userId ?? hashToken(h.token!);

export const put = (shop: Shop, holder: Holder, variantId: string, quantity = 1, designId = '') =>
  addLines(shop, holder, ownerOf(holder), { lines: [{ variantId, quantity, designId }], how: 'add', key: newId('key') });

export const PERSON = {
  contact: { name: 'Ada Test', email: 'ada@example.com', phone: '+2348031234567' },
  address: { street: '1 Test Close', city: 'Ikeja', state: 'Lagos' as NigerianState, note: '' },
};

export async function order(shop: Shop, holder: Holder, state: NigerianState = 'Lagos') {
  const quote = await makeQuote(shop, holder, { state, deliveryId: null, code: null });
  const started = await placeOrder(
    shop,
    holder,
    { quoteId: quote.id, key: newId('key'), ...PERSON, address: { ...PERSON.address, state } },
    ORIGIN,
  );
  return { quote, ...started };
}

export async function stockOf(shop: Shop, id: string): Promise<{ stock: number; reserved: number }> {
  const { rows } = await shop.db.query<{ stock: number; reserved: number }>(
    'select stock, reserved from variants where id = $1',
    [id],
  );
  return rows[0]!;
}

export const setStock = (shop: Shop, id: string, stock: number) =>
  shop.db.query('update variants set stock = $2, reserved = 0 where id = $1', [id, stock]);
