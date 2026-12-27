import type { Queryable } from '../db/types.ts';
import { SYSTEM, type Shop, type Tx } from './shop.ts';

interface Held {
  variantId: string;
  quantity: number;
}

/** What an order holds, one row per variant, always in the same order so two orders never wait for each other. */
async function heldBy(tx: Tx, orderId: string): Promise<Held[]> {
  const { rows } = await tx.query<Held>(
    `select variant_id as "variantId", sum(quantity)::int as quantity from order_lines where order_id = $1
     group by variant_id order by variant_id`,
    [orderId],
  );
  return rows;
}

/** Sets pieces aside for an order, all of them or none. Returns the first that ran out. */
export async function reserve(tx: Tx, orderId: string): Promise<string | null> {
  for (const { variantId, quantity } of await heldBy(tx, orderId)) {
    const { count } = await tx.query(
      'update variants set reserved = reserved + $2 where id = $1 and active and stock - reserved >= $2',
      [variantId, quantity],
    );
    if (count === 0) return variantId;
  }
  await tx.query('update orders set holds_stock = true where id = $1', [orderId]);
  return null;
}

export async function release(tx: Tx, orderId: string): Promise<void> {
  // Whoever clears the flag gives the pieces back. A second attempt finds nothing to do.
  const { count } = await tx.query('update orders set holds_stock = false where id = $1 and holds_stock', [orderId]);
  if (count === 0) return;
  for (const { variantId, quantity } of await heldBy(tx, orderId))
    await tx.query('update variants set reserved = reserved - $2 where id = $1', [variantId, quantity]);
}

/** Turns pieces set aside into pieces sold. */
export async function sell(tx: Tx, orderId: string): Promise<void> {
  await tx.query('update orders set holds_stock = false where id = $1', [orderId]);
  for (const { variantId, quantity } of await heldBy(tx, orderId)) {
    const { rows } = await tx.query<{ stock: number }>(
      'update variants set stock = stock - $2, reserved = reserved - $2 where id = $1 returning stock',
      [variantId, quantity],
    );
    await tx.query(
      `insert into stock_moves (variant_id, change, stock_after, reason, actor, order_id) values ($1, $2, $3, 'Sold', $4, $5)`,
      [variantId, -quantity, rows[0]!.stock, SYSTEM.name, orderId],
    );
  }
}

export async function note(
  tx: Queryable,
  orderId: string,
  kind: string,
  message: string,
  { actor = SYSTEM.name, forBuyer = true } = {},
): Promise<void> {
  await tx.query('insert into order_events (order_id, kind, message, actor, for_buyer) values ($1, $2, $3, $4, $5)', [
    orderId,
    kind,
    message,
    actor,
    forBuyer,
  ]);
}

/**
 * Puts pieces back on sale when nobody paid in time. There is no clock running
 * in the background: it is called before anything that depends on the count.
 */
export async function releaseExpired(shop: Shop): Promise<void> {
  const { rows } = await shop.db.query<{ id: string }>(
    `select id from orders where holds_stock and reserved_until < $1 and payment_status in ('pending', 'failed') limit 50`,
    [shop.now()],
  );
  for (const { id } of rows)
    await shop.db.transaction(async (tx) => {
      const { count } = await tx.query(
        `update orders set payment_status = 'expired', updated_at = now(), version = version + 1
         where id = $1 and holds_stock and reserved_until < $2 and payment_status in ('pending', 'failed')`,
        [id, shop.now()],
      );
      if (count === 0) return;
      await release(tx, id);
      await note(tx, id, 'expired', 'The payment was not finished in time, so the pieces went back on sale.');
    });
  if (rows.length > 0) shop.onCatalogueChange();
}
