import type { z } from 'zod';
import type { adjustStockSchema, stockMoveSchema, updateVariantSchema, VariantRow } from '../../../domain/shop/contract/admin.ts';
import { ShopError } from '../../../domain/shop/errors.ts';
import { LOW_STOCK } from '../../../domain/shop/variant.ts';
import { record } from '../audit.ts';
import type { Actor, Shop } from '../shop.ts';
import { VARIANT } from './products.ts';

export async function updateVariant(
  shop: Shop,
  actor: Actor,
  id: string,
  input: z.output<typeof updateVariantSchema>,
): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const { rows } = await tx.query<{ sku: string; priceKobo: number; active: boolean; version: number }>(
      'select sku, price_kobo as "priceKobo", active, version from variants where id = $1 and vendor_id = $2 for update',
      [id, shop.vendorId],
    );
    const before = rows[0];
    if (!before) throw new ShopError('NOT_FOUND');
    if (before.version !== input.version) throw new ShopError('CHANGED_MEANWHILE');
    const { rows: twins } = await tx.query('select 1 from variants where vendor_id = $1 and sku = $2 and id <> $3', [
      shop.vendorId,
      input.sku,
      id,
    ]);
    if (twins.length > 0)
      throw new ShopError('SKU_TAKEN', { fields: [{ field: 'sku', message: 'Another piece already uses this SKU.' }] });
    await tx.query('update variants set sku = $2, price_kobo = $3, active = $4, version = version + 1 where id = $1', [
      id,
      input.sku,
      input.priceKobo,
      input.active,
    ]);
    // Once staff set a price it is no longer a sample.
    if (before.priceKobo !== input.priceKobo)
      await tx.query('update products set sample = false where id = (select product_id from variants where id = $1)', [id]);
    const { version: _, ...now } = input;
    await record(tx, shop.vendorId, actor, {
      action: 'Variant changed',
      entity: 'variant',
      entityId: id,
      detail: { before, now },
    });
  });
  shop.onCatalogueChange();
}

export async function adjustStock(
  shop: Shop,
  actor: Actor,
  id: string,
  input: z.output<typeof adjustStockSchema>,
): Promise<void> {
  await shop.db.transaction(async (tx) => {
    // One statement, so two people counting at once can never lose each other's change.
    const { rows } = await tx.query<{ stock: number }>(
      `update variants set stock = stock + $3, version = version + 1 where id = $1 and vendor_id = $2 and stock + $3 >= reserved returning stock`,
      [id, shop.vendorId, input.change],
    );
    if (!rows[0])
      throw new ShopError('NOT_ENOUGH_STOCK', { message: 'That would leave fewer than are already set aside for open orders.' });
    await tx.query(
      'insert into stock_moves (variant_id, change, stock_after, reason, note, actor) values ($1, $2, $3, $4, $5, $6)',
      [id, input.change, rows[0].stock, input.reason, input.note, actor.name],
    );
    await record(tx, shop.vendorId, actor, {
      action: 'Stock adjusted',
      entity: 'variant',
      entityId: id,
      reason: input.note ? `${input.reason}: ${input.note}` : input.reason,
      detail: { change: input.change, after: rows[0].stock },
    });
  });
  shop.onCatalogueChange();
}

export async function stockHistory(shop: Shop, id: string): Promise<z.output<typeof stockMoveSchema>[]> {
  const { rows } = await shop.db.query<Omit<z.output<typeof stockMoveSchema>, 'at'> & { at: Date }>(
    `select m.id, m.change, m.stock_after as "stockAfter", m.reason, m.note, m.actor, m.created_at as at
     from stock_moves m join variants v on v.id = m.variant_id where m.variant_id = $1 and v.vendor_id = $2 order by m.id desc limit 30`,
    [id, shop.vendorId],
  );
  return rows.map((r) => ({ ...r, at: r.at.toISOString() }));
}

/** The variants most in need of more. */
export async function lowStock(shop: Shop, limit: number): Promise<VariantRow[]> {
  const { rows } = await shop.db.query<VariantRow>(
    `${VARIANT} where v.vendor_id = $1 and v.active and p.status = 'published' and v.stock - v.reserved <= $2
     order by v.stock - v.reserved, p.name, v.position limit $3`,
    [shop.vendorId, LOW_STOCK, limit],
  );
  return rows;
}
