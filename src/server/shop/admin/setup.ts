import type { z } from 'zod';
import type {
  AdminDiscount,
  categoryInputSchema,
  deliverySettingsSchema,
  discountInputSchema,
  policyInputSchema,
  ShopCategory,
  ShopSettings,
} from '../../../domain/shop/contract/admin.ts';
import { ShopError } from '../../../domain/shop/errors.ts';
import { record } from '../audit.ts';
import { newId } from '../ids.ts';
import { STORE, type Actor, type Shop } from '../shop.ts';

export async function listCategories(shop: Shop): Promise<ShopCategory[]> {
  const { rows } = await shop.db.query<ShopCategory>(
    `select c.id, c.parent_id as "parentId", c.name, c.position, c.active,
      (select count(*)::int from products p where p.category_id = c.id and p.status <> 'archived') as products
     from categories c left join categories up on up.id = c.parent_id
     where c.vendor_id = $1 order by coalesce(up.position, c.position), c.parent_id nulls first, c.position, c.name`,
    [shop.vendorId],
  );
  return rows;
}

/** `id` is null for a new one. */
export async function saveCategory(
  shop: Shop,
  actor: Actor,
  id: string | null,
  input: z.output<typeof categoryInputSchema>,
): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const { rows: all } = await tx.query<{ id: string; name: string; parentId: string | null }>(
      'select id, name, parent_id as "parentId" from categories where vendor_id = $1',
      [shop.vendorId],
    );
    if (id && !all.some((c) => c.id === id)) throw new ShopError('NOT_FOUND');
    if (all.some((c) => c.id !== id && c.name.toLowerCase() === input.name.toLowerCase()))
      throw new ShopError('NAME_TAKEN', { fields: [{ field: 'name', message: 'There is already a category with this name.' }] });
    const parent = all.find((c) => c.id === input.parentId);
    const bad =
      input.parentId !== null && (!parent || parent.parentId !== null || parent.id === id || all.some((c) => c.parentId === id));
    if (bad)
      throw new ShopError('INVALID_REQUEST', { fields: [{ field: 'parentId', message: 'Categories go one level deep.' }] });
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const key = id ?? (slug && !all.some((c) => c.id === slug) ? slug : newId('cat'));
    await tx.query(
      `insert into categories (id, vendor_id, parent_id, name, position, active) values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do update set parent_id = excluded.parent_id, name = excluded.name, active = excluded.active`,
      [key, shop.vendorId, input.parentId, input.name, all.length, input.active],
    );
    await record(tx, shop.vendorId, actor, {
      action: id ? 'Category changed' : 'Category created',
      entity: 'category',
      entityId: key,
    });
  });
  shop.onCatalogueChange();
}

export async function readDelivery(shop: Shop): Promise<z.output<typeof deliverySettingsSchema>> {
  const [policies, closed] = await Promise.all([
    shop.db.query<z.output<typeof deliverySettingsSchema>['policies'][number]>(
      `select id, name, states, fee_kobo as "feeKobo", min_days as "minDays", max_days as "maxDays", cutoff_hour as "cutoffHour", active, version
       from delivery_policies where vendor_id = $1 order by position, id`,
      [shop.vendorId],
    ),
    shop.db.query<{ day: string; note: string }>('select day, note from closed_days where vendor_id = $1 order by day', [
      shop.vendorId,
    ]),
  ]);
  return { policies: policies.rows, closed: closed.rows };
}

/** Changes what new quotes say. Orders keep the fee and dates they were placed with. */
export async function savePolicy(
  shop: Shop,
  actor: Actor,
  id: string | null,
  input: z.output<typeof policyInputSchema>,
): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const fields = [input.name, input.states, input.feeKobo, input.minDays, input.maxDays, input.cutoffHour, input.active];
    const key = id ?? newId('dlv');
    const { count } = id
      ? await tx.query(
          `update delivery_policies set name = $3, states = $4::text[], fee_kobo = $5, min_days = $6, max_days = $7, cutoff_hour = $8,
            active = $9, version = version + 1 where id = $1 and vendor_id = $2`,
          [id, shop.vendorId, ...fields],
        )
      : await tx.query(
          `insert into delivery_policies (id, vendor_id, name, states, fee_kobo, min_days, max_days, cutoff_hour, active, position)
           values ($1, $2, $3, $4::text[], $5, $6, $7, $8, $9, 100)`,
          [key, shop.vendorId, ...fields],
        );
    if (count === 0) throw new ShopError('NOT_FOUND');
    await record(tx, shop.vendorId, actor, {
      action: id ? 'Delivery option changed' : 'Delivery option added',
      entity: 'delivery',
      entityId: key,
      detail: input,
    });
  });
}

export async function closeDay(shop: Shop, actor: Actor, day: string, text: string): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await tx.query(
      'insert into closed_days (vendor_id, day, note) values ($1, $2, $3) on conflict (vendor_id, day) do update set note = excluded.note',
      [shop.vendorId, day, text],
    );
    await record(tx, shop.vendorId, actor, { action: 'Closed day added', entity: 'delivery', entityId: day, reason: text });
  });
}

export async function openDay(shop: Shop, actor: Actor, day: string): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await tx.query('delete from closed_days where vendor_id = $1 and day = $2', [shop.vendorId, day]);
    await record(tx, shop.vendorId, actor, { action: 'Closed day removed', entity: 'delivery', entityId: day });
  });
}

export async function readSettings(shop: Shop): Promise<ShopSettings> {
  const { rows } = await shop.db.query<ShopSettings>(
    `select name, support_email as "supportEmail", support_phone as "supportPhone", tax_basis_points as "taxBasisPoints",
      tax_included as "taxIncluded" from stores where id = $1`,
    [STORE],
  );
  return rows[0]!;
}

export async function saveSettings(shop: Shop, actor: Actor, input: ShopSettings): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await tx.query(
      `update stores set name = $2, support_email = $3, support_phone = $4, tax_basis_points = $5, tax_included = $6, updated_at = now() where id = $1`,
      [STORE, input.name, input.supportEmail, input.supportPhone, input.taxBasisPoints, input.taxIncluded],
    );
    await record(tx, shop.vendorId, actor, { action: 'Settings changed', entity: 'store', entityId: STORE, detail: input });
  });
}

export async function listDiscounts(shop: Shop): Promise<AdminDiscount[]> {
  const { rows } = await shop.db.query<AdminDiscount>(
    `select code, percent, amount_kobo as "amountKobo", minimum_kobo as "minimumKobo", max_uses as "maxUses", used, active
     from discounts where vendor_id = $1 order by created_at desc`,
    [shop.vendorId],
  );
  return rows;
}

export async function saveDiscount(shop: Shop, actor: Actor, input: z.output<typeof discountInputSchema>): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await tx.query(
      `insert into discounts (vendor_id, code, percent, amount_kobo, minimum_kobo, max_uses, active) values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (vendor_id, code) do update set percent = excluded.percent, amount_kobo = excluded.amount_kobo,
        minimum_kobo = excluded.minimum_kobo, max_uses = excluded.max_uses, active = excluded.active`,
      [shop.vendorId, input.code, input.percent, input.amountKobo, input.minimumKobo, input.maxUses, input.active],
    );
    await record(tx, shop.vendorId, actor, {
      action: 'Discount code saved',
      entity: 'discount',
      entityId: input.code,
      detail: input,
    });
  });
}
