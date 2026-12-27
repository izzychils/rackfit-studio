import type { PaymentStatus } from '../../domain/shop/order-status.ts';
import type { Shop, Tx } from './shop.ts';
import { note, sell } from './stock.ts';

interface Attempt {
  orderId: string;
  status: 'started' | 'success' | 'failed' | 'mismatch';
  amountKobo: number;
  currency: string;
  provider: string;
}
interface OrderRow {
  id: string;
  paymentStatus: PaymentStatus;
  holdsStock: boolean;
  cartId: string | null;
  code: string | null;
}

/**
 * Asks the payment company what became of a payment, and writes it down once.
 * The shopper coming back and the company's own message both end up here, in
 * either order and as often as they like. Returns the order's private token.
 */
export async function settle(shop: Shop, reference: string): Promise<{ token: string } | null> {
  const { rows } = await shop.db.query<Attempt & { token: string }>(
    `select p.order_id as "orderId", p.status, p.provider, o.access_token as token from payments p join orders o on o.id = p.order_id
     where p.reference = $1`,
    [reference],
  );
  const attempt = rows[0];
  if (!attempt) return null;
  const { token } = attempt;
  if (attempt.status === 'success' || attempt.status === 'mismatch' || shop.payments?.id !== attempt.provider) return { token };

  const check = await shop.payments.check(reference);
  if (check.state === 'open') return { token };
  await shop.db.transaction(async (tx) => {
    const { rows: orders } = await tx.query<OrderRow>(
      `select id, payment_status as "paymentStatus", holds_stock as "holdsStock", cart_id as "cartId", discount_code as code
       from orders where id = $1 for update`,
      [attempt.orderId],
    );
    const { rows: attempts } = await tx.query<Attempt>(
      'select status, amount_kobo as "amountKobo", currency from payments where reference = $1 for update',
      [reference],
    );
    const [order, now] = [orders[0]!, attempts[0]!];
    // The other caller got here first.
    if (now.status === 'success' || now.status === 'mismatch') return;
    if (check.state === 'failed') {
      if (now.status === 'failed') return;
      await close(tx, reference, 'failed');
      if (order.paymentStatus !== 'pending') return;
      await mark(tx, order.id, 'failed');
      await note(tx, order.id, 'failed', 'The payment did not go through. Nothing was charged.');
      return;
    }
    const matches = check.reference === reference && check.amountKobo === now.amountKobo && check.currency === now.currency;
    if (!matches) {
      await close(tx, reference, 'mismatch');
      if (order.paymentStatus === 'paid') {
        // The order itself is fine. This is extra money, for the wrong amount.
        await note(
          tx,
          order.id,
          'paid-twice',
          `Another payment came in for a wrong amount, with reference ${reference}. Refund it.`,
          {
            forBuyer: false,
          },
        );
        return;
      }
      await mark(tx, order.id, 'review');
      await note(tx, order.id, 'mismatch', 'The payment does not match the order. We are looking into it.');
      return;
    }
    await close(tx, reference, 'success');
    if (order.paymentStatus === 'paid' || order.paymentStatus === 'review') {
      await note(tx, order.id, 'paid-twice', `Paid a second time, with reference ${reference}. Refund one of the two.`, {
        forBuyer: false,
      });
      return;
    }
    if (!order.holdsStock) {
      // The pieces went back on sale. Somebody has to look before anything is promised.
      await tx.query('update orders set paid_at = $2 where id = $1', [order.id, shop.now()]);
      await mark(tx, order.id, 'review');
      await note(tx, order.id, 'late', 'Your payment arrived after the pieces were released. We will confirm or refund it.');
      return;
    }
    await confirm(shop, tx, order);
  });
  shop.onCatalogueChange();
  return { token };
}

const close = (tx: Tx, reference: string, status: Attempt['status']) =>
  tx.query('update payments set status = $2, verified_at = now() where reference = $1', [reference, status]);

const mark = (tx: Tx, orderId: string, status: PaymentStatus) =>
  tx.query('update orders set payment_status = $2, updated_at = now(), version = version + 1 where id = $1', [orderId, status]);

/** The one step that makes an order real. The caller holds the order's lock and its pieces are set aside. */
export async function confirm(shop: Shop, tx: Tx, order: Pick<OrderRow, 'id' | 'cartId' | 'code'>): Promise<void> {
  await sell(tx, order.id);
  await tx.query(
    `update orders set payment_status = 'paid', status = 'new', reserved_until = null, paid_at = coalesce(paid_at, $2),
      updated_at = now(), version = version + 1 where id = $1`,
    [order.id, shop.now()],
  );
  await note(tx, order.id, 'paid', 'Payment received. This is your receipt.');
  if (order.code)
    await tx.query('update discounts set used = used + 1 where vendor_id = $1 and code = $2', [shop.vendorId, order.code]);
  if (order.cartId) {
    // Only what was bought leaves the cart. Anything added since stays.
    await tx.query(
      `delete from cart_lines l using order_lines o where l.cart_id = $1 and o.order_id = $2
       and l.variant_id = o.variant_id and l.design_id = coalesce(o.design_id, '')`,
      [order.cartId, order.id],
    );
    await tx.query('update carts set version = version + 1 where id = $1', [order.cartId]);
  }
}

/** The payment company's own message. Its contents are only a hint: the answer comes from asking. */
export async function hearFromPaystack(shop: Shop, body: Uint8Array, id: string): Promise<void> {
  const event = JSON.parse(new TextDecoder().decode(body)) as { event?: string; data?: { reference?: string } };
  const { rows } = await shop.db.query('select 1 from webhook_events where id = $1', [id]);
  if (rows.length > 0) return;
  const reference = event.data?.reference;
  if (event.event === 'charge.success' && typeof reference === 'string') await settle(shop, reference);
  // Written last, so a message that failed half way is worked through when it is sent again.
  await shop.db.query('insert into webhook_events (id, type, reference) values ($1, $2, $3) on conflict do nothing', [
    id,
    String(event.event ?? 'unknown').slice(0, 60),
    typeof reference === 'string' ? reference.slice(0, 100) : null,
  ]);
}
