import type { PaymentStart } from '../../domain/shop/contract/checkout.ts';
import type { QuoteBody } from '../../domain/shop/contract/checkout.ts';
import type { Address } from '../../domain/shop/contract/account.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import { canRetry, type PaymentStatus } from '../../domain/shop/order-status.ts';
import { findCart, type Holder } from './carts.ts';
import { newId, newOrderNumber, newToken } from './ids.ts';
import { dealOf, makeQuote, priceCart } from './quotes.ts';
import type { Shop, Tx } from './shop.ts';
import { note, release, releaseExpired, reserve } from './stock.ts';

/** How long pieces are kept aside while somebody is paying. */
export const HOLD_MINUTES = 30;
/** After this the prices are too old to pay. */
const RETRY_HOURS = 24;

interface PayInput {
  quoteId: string;
  key: string;
  contact: { name: string; email: string; phone: string };
  address: Address;
}

interface OpenOrder {
  id: string;
  number: string;
  token: string;
  email: string;
  totalKobo: number;
  currency: string;
  paymentStatus: PaymentStatus;
  holdsStock: boolean;
  createdAt: Date;
}
const OPEN_ORDER = `select id, number, access_token as token, email, total_kobo as "totalKobo", currency,
  payment_status as "paymentStatus", holds_stock as "holdsStock", created_at as "createdAt" from orders`;

/** Places the order and opens a payment for it. Pressing the button twice still makes one order. */
export async function placeOrder(shop: Shop, holder: Holder, input: PayInput, origin: string): Promise<PaymentStart> {
  if (!shop.payments) throw new ShopError('PAYMENT_OFF');
  await releaseExpired(shop);
  const placed = async () => (await shop.db.query<OpenOrder>(`${OPEN_ORDER} where request_key = $1`, [input.key])).rows[0];
  const order =
    (await placed()) ??
    (await createOrder(shop, holder, input).catch(async (error: unknown) => {
      // Two presses at the same moment: the database lets one through, and both belong to that order.
      const twin = (error as { code?: string }).code === '23505' ? await placed() : undefined;
      if (!twin) throw error;
      return twin;
    }));
  return pay(shop, order.id, origin);
}

async function createOrder(shop: Shop, holder: Holder, input: PayInput): Promise<{ id: string }> {
  const cart = await findCart(shop.db, holder);
  if (!cart) throw new ShopError('CART_EMPTY');
  const { rows } = await shop.db.query<{ body: QuoteBody; expired: boolean }>(
    'select body, expires_at <= $3 as expired from quotes where id = $1 and cart_id = $2',
    [input.quoteId, cart.id, shop.now()],
  );
  const agreed = rows[0];
  if (!agreed) throw new ShopError('QUOTE_EXPIRED');
  const wish = { state: agreed.body.state, deliveryId: agreed.body.delivery.id, code: agreed.body.code };
  if (input.address.state !== agreed.body.state || agreed.expired) {
    const quote = await makeQuote(shop, holder, { ...wish, state: input.address.state });
    // An old total that still holds is not worth stopping anybody for.
    if (dealOf(quote) !== dealOf(agreed.body))
      throw new ShopError(agreed.expired ? 'QUOTE_EXPIRED' : 'QUOTE_CHANGED', { detail: { quote } });
  }

  const id = newId('ord');
  const placed = await shop.db.transaction(async (tx) => {
    // An earlier try from this cart gives its pieces back first, so it cannot stand in the way of this one.
    const { rows: earlier } = await tx.query<{ id: string }>(
      'select id from orders where cart_id = $1 and holds_stock for update',
      [cart.id],
    );
    for (const old of earlier) {
      await release(tx, old.id);
      await tx.query(`update orders set payment_status = 'expired', updated_at = now(), version = version + 1 where id = $1`, [
        old.id,
      ]);
      await note(tx, old.id, 'expired', 'Replaced by a newer order from the same cart.');
    }
    const { body } = await priceCart(shop, tx, cart, wish);
    if (dealOf(body) !== dealOf(agreed.body)) return false;
    await writeOrder(shop, tx, id, cart.id, holder.userId, input, body);
    const gone = await reserve(tx, id);
    // Thrown, not returned: everything above has to be undone.
    if (gone) throw new ShopError('VARIANT_UNAVAILABLE', { message: 'Somebody just bought the last one. Check your cart.' });
    return true;
  });
  if (!placed) throw new ShopError('QUOTE_CHANGED', { detail: { quote: await makeQuote(shop, holder, wish) } });
  return { id };
}

async function writeOrder(
  shop: Shop,
  tx: Tx,
  id: string,
  cartId: string,
  userId: string | null,
  { key, contact, address }: PayInput,
  body: QuoteBody,
): Promise<void> {
  const holdUntil = new Date(shop.now().getTime() + HOLD_MINUTES * 60_000);
  await tx.query(
    `insert into orders (id, number, vendor_id, user_id, cart_id, access_token, request_key, name, email, phone, address, quote,
      discount_code, total_kobo, currency, payment_status, status, holds_stock, reserved_until, eta_from, eta_to, practice, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13, $14, $15, 'pending', 'waiting', false, $16, $17, $18, $19, $20)`,
    [
      id,
      newOrderNumber(),
      shop.vendorId,
      userId,
      cartId,
      newToken(),
      key,
      contact.name,
      contact.email,
      contact.phone,
      JSON.stringify(address),
      // Signed links run out, so the snapshot keeps the design's id and not its picture.
      JSON.stringify({ ...body, lines: body.lines.map((l) => ({ ...l, design: l.design && { ...l.design, preview: null } })) }),
      body.code,
      body.totals.totalKobo,
      body.currency,
      holdUntil,
      body.delivery.from,
      body.delivery.to,
      shop.payments?.mode === 'practice',
      shop.now(),
    ],
  );
  for (const [i, l] of body.lines.entries())
    await tx.query(
      `insert into order_lines (id, order_id, position, product_id, variant_id, sku, name, color, size, material, picture, quantity,
        unit_kobo, design_id, design_fee_kobo) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
      [
        newId('oln'),
        id,
        i,
        l.productId,
        l.variantId,
        l.sku,
        l.name,
        l.color,
        l.size,
        l.material,
        l.picture,
        l.quantity,
        l.unitKobo,
        l.design?.id ?? null,
        l.design?.feeKobo ?? 0,
      ],
    );
  await note(tx, id, 'placed', 'Order placed. Waiting for payment.');
}

/** Opens a payment for an order that has not been paid yet. Every try gets a reference of its own. */
async function pay(shop: Shop, orderId: string, origin: string): Promise<PaymentStart> {
  const { payments } = shop;
  if (!payments) throw new ShopError('PAYMENT_OFF');
  const reference = newId('RF').replaceAll('_', '-');
  const order = await shop.db.transaction(async (tx) => {
    const { rows } = await tx.query<OpenOrder>(`${OPEN_ORDER} where id = $1 for update`, [orderId]);
    const found = rows[0];
    if (!found) throw new ShopError('NOT_FOUND');
    const old = shop.now().getTime() - found.createdAt.getTime() > RETRY_HOURS * 60 * 60_000;
    if (!canRetry(found.paymentStatus) || old) throw new ShopError('ORDER_CLOSED');
    if (!found.holdsStock && (await reserve(tx, found.id)))
      throw new ShopError('VARIANT_UNAVAILABLE', {
        message: 'One of these pieces has sold out since. Start again from your cart.',
      });
    await tx.query(
      `update orders set payment_status = 'pending', reserved_until = $2, updated_at = now(), version = version + 1 where id = $1`,
      [found.id, new Date(shop.now().getTime() + HOLD_MINUTES * 60_000)],
    );
    await tx.query(
      `insert into payments (reference, order_id, provider, amount_kobo, currency, status) values ($1, $2, $3, $4, $5, 'started')`,
      [reference, found.id, payments.id, found.totalKobo, found.currency],
    );
    return found;
  });
  try {
    const url = await payments.start({
      reference,
      email: order.email,
      amountKobo: order.totalKobo,
      currency: order.currency,
      returnUrl: `${origin}/api/shop/payments/return?reference=${reference}`,
      orderNumber: order.number,
    });
    await shop.db.query('update payments set url = $2 where reference = $1', [reference, url]);
    return { url, order: order.token };
  } catch (error) {
    await shop.db.query(`update payments set status = 'failed' where reference = $1`, [reference]);
    throw error;
  }
}

/** "Try again" on the order page. */
export async function retryPayment(shop: Shop, token: string, origin: string): Promise<PaymentStart> {
  await releaseExpired(shop);
  const { rows } = await shop.db.query<{ id: string }>('select id from orders where access_token = $1', [token]);
  if (!rows[0]) throw new ShopError('NOT_FOUND');
  return pay(shop, rows[0].id, origin);
}
