import { ShopError } from '../../domain/shop/errors.ts';
import { KEEP_DAYS } from '../../domain/shop/keep.ts';
import { checkPassword } from './accounts.ts';
import type { Shop } from './shop.ts';

const DAY = 86_400_000;

/** Pictures people sent that no design points at any more. Product pictures are never touched. */
const LOOSE = `m.kind in ('artwork', 'preview') and not exists (
  select 1 from designs d where d.preview_id = m.id
    or d.document -> 'sides' -> 'front' ->> 'artworkId' = m.id
    or d.document -> 'sides' -> 'back' ->> 'artworkId' = m.id)`;
/** Designs that are in nobody's cart and nobody's order. */
const UNUSED = `not exists (select 1 from cart_lines c where c.design_id = d.id)
  and not exists (select 1 from order_lines o where o.design_id = d.id)`;

/**
 * Forgets what is no longer needed: old guest carts, designs nobody bought, and
 * the name and address on orders that were never paid. Paid orders stay.
 */
export async function tidy(shop: Shop): Promise<void> {
  const before = (days: number) => new Date(shop.now().getTime() - days * DAY);
  const old = before(KEEP_DAYS);
  await shop.db.transaction(async (tx) => {
    await tx.query('delete from carts where user_id is null and updated_at < $1', [old]);
    await tx.query(`delete from designs d where d.created_at < $1 and ${UNUSED}`, [old]);
    await tx.query(`delete from media m where m.created_at < $1 and ${LOOSE}`, [old]);
    await tx.query(
      `update orders set name = 'Removed', email = '', phone = '',
         address = jsonb_build_object('street', 'Removed', 'city', 'Removed', 'state', address ->> 'state', 'note', '')
       where payment_status in ('failed', 'expired') and paid_at is null and updated_at < $1 and email <> ''`,
      [old],
    );
    await tx.query('delete from user_sessions where expires_at < $1', [shop.now()]);
    await tx.query('delete from quotes where expires_at < $1', [before(1)]);
    await tx.query('delete from idempotency where created_at < $1', [before(7)]);
  });
}

/**
 * Closes an account for good. The orders stay with the shop, which has to be able
 * to answer for them, but they no longer lead to a person who can sign in.
 */
export async function removeAccount(shop: Shop, userId: string, password: string): Promise<void> {
  await shop.db.transaction(async (tx) => {
    // Owners first, so the last two cannot both leave in the same moment.
    const { rows: owners } = await tx.query<{ userId: string }>(
      `select user_id as "userId" from staff where vendor_id = $1 and role = 'owner' for update`,
      [shop.vendorId],
    );
    const { rows } = await tx.query<{ password: string | null }>('select password from users where id = $1 for update', [userId]);
    if (!rows[0] || !(await checkPassword(password, rows[0].password)))
      throw new ShopError('INVALID_REQUEST', { fields: [{ field: 'password', message: 'That is not your password.' }] });
    if (owners.length === 1 && owners[0]!.userId === userId)
      throw new ShopError('LAST_OWNER', { message: 'You are the only owner of this shop. Make somebody else an owner first.' });
    // The outfit, the cart, the sign-ins and any role go with it.
    await tx.query('delete from users where id = $1', [userId]);
    await tx.query(`delete from designs d where d.owner = $1 and ${UNUSED}`, [userId]);
    await tx.query(`delete from media m where m.owner = $1 and ${LOOSE}`, [userId]);
  });
}
