import type { z } from 'zod';
import type { etaSchema, fulfilmentSchema, settleSchema } from '../../../domain/shop/contract/admin.ts';
import { formatWindow } from '../../../domain/shop/delivery.ts';
import { ShopError } from '../../../domain/shop/errors.ts';
import { nextSteps, ORDER_LABEL, type OrderStatus, type PaymentStatus } from '../../../domain/shop/order-status.ts';
import { record } from '../audit.ts';
import { confirm } from '../settle.ts';
import type { Actor, Shop, Tx } from '../shop.ts';
import { note, release, reserve } from '../stock.ts';

interface Row {
  id: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  version: number;
  holdsStock: boolean;
  cartId: string | null;
  code: string | null;
  from: string;
  to: string;
}

async function lock(shop: Shop, tx: Tx, id: string, version: number): Promise<Row> {
  const { rows } = await tx.query<Row>(
    `select id, payment_status as "paymentStatus", status, version, holds_stock as "holdsStock", cart_id as "cartId",
      discount_code as code, eta_from as "from", eta_to as "to" from orders where id = $1 and vendor_id = $2 for update`,
    [id, shop.vendorId],
  );
  if (!rows[0]) throw new ShopError('NOT_FOUND');
  if (rows[0].version !== version) throw new ShopError('CHANGED_MEANWHILE');
  return rows[0];
}

/** Moves a paid order one step along. */
export async function moveOrder(shop: Shop, actor: Actor, id: string, input: z.output<typeof fulfilmentSchema>): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const order = await lock(shop, tx, id, input.version);
    if (!nextSteps(order.paymentStatus, order.status).includes(input.status)) throw new ShopError('WRONG_STEP');
    if (input.status === 'cancelled' && !input.reason)
      throw new ShopError('INVALID_REQUEST', { fields: [{ field: 'reason', message: 'Say why it is cancelled.' }] });
    await tx.query('update orders set status = $2, updated_at = now(), version = version + 1 where id = $1', [id, input.status]);
    if (input.status === 'cancelled') await putBack(tx, id, actor);
    const why = input.reason ? ` ${input.reason}` : '';
    await note(tx, id, input.status, `${ORDER_LABEL[input.status]}.${why}`, { actor: actor.name });
    await record(tx, shop.vendorId, actor, {
      action: `Order: ${ORDER_LABEL[input.status].toLowerCase()}`,
      entity: 'order',
      entityId: id,
      reason: input.reason,
      detail: { from: order.status, to: input.status },
    });
  });
  if (input.status === 'cancelled') shop.onCatalogueChange();
}

/** Pieces from a cancelled order can be sold again. */
async function putBack(tx: Tx, orderId: string, actor: Actor): Promise<void> {
  await tx.query(
    `with sold as (select variant_id, sum(quantity)::int as n from order_lines where order_id = $1 group by variant_id),
      back as (update variants v set stock = v.stock + sold.n from sold where v.id = sold.variant_id returning v.id, v.stock, sold.n)
     insert into stock_moves (variant_id, change, stock_after, reason, actor, order_id) select id, n, stock, 'Order cancelled', $2, $1 from back`,
    [orderId, actor.name],
  );
}

export async function changeEta(shop: Shop, actor: Actor, id: string, input: z.output<typeof etaSchema>): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const order = await lock(shop, tx, id, input.version);
    if (order.paymentStatus !== 'paid' || order.status === 'delivered' || order.status === 'cancelled')
      throw new ShopError('WRONG_STEP');
    await tx.query('update orders set eta_from = $2, eta_to = $3, updated_at = now(), version = version + 1 where id = $1', [
      id,
      input.from,
      input.to,
    ]);
    await note(tx, id, 'eta', `New delivery date: ${formatWindow(input)}. ${input.reason}`, { actor: actor.name });
    await record(tx, shop.vendorId, actor, {
      action: 'Delivery date changed',
      entity: 'order',
      entityId: id,
      reason: input.reason,
      detail: { before: [order.from, order.to], after: [input.from, input.to] },
    });
  });
}

/** Decides an order that was paid late or for the wrong amount. */
export async function settleByHand(shop: Shop, actor: Actor, id: string, input: z.output<typeof settleSchema>): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const order = await lock(shop, tx, id, input.version);
    if (order.paymentStatus !== 'review') throw new ShopError('WRONG_STEP');
    if (input.decision === 'accept') {
      if (!order.holdsStock && (await reserve(tx, id)))
        throw new ShopError('NOT_ENOUGH_STOCK', { message: 'A piece has sold out. Add stock, or cancel and refund.' });
      await confirm(shop, tx, order);
    } else {
      if (order.holdsStock) await release(tx, id);
      await tx.query(
        `update orders set payment_status = 'failed', status = 'cancelled', updated_at = now(), version = version + 1 where id = $1`,
        [id],
      );
      await note(tx, id, 'cancelled', `Cancelled. Your payment will be refunded. ${input.reason}`, { actor: actor.name });
    }
    await record(tx, shop.vendorId, actor, {
      action: input.decision === 'accept' ? 'Held payment accepted' : 'Held payment cancelled, refund due',
      entity: 'order',
      entityId: id,
      reason: input.reason,
    });
  });
  shop.onCatalogueChange();
}
