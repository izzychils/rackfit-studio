import type { z } from 'zod';
import type { auditRowSchema, StaffMember } from '../../../domain/shop/contract/admin.ts';
import { ShopError } from '../../../domain/shop/errors.ts';
import { ROLE_INFO, type Role } from '../../../domain/shop/roles.ts';
import type { Queryable } from '../../db/types.ts';
import { record } from '../audit.ts';
import { newId } from '../ids.ts';
import type { Actor, Shop } from '../shop.ts';

export async function listStaff(shop: Shop, you: string): Promise<StaffMember[]> {
  const { rows } = await shop.db.query<Omit<StaffMember, 'since' | 'you'> & { since: Date }>(
    `select s.user_id as "userId", u.name, u.email, s.role, s.created_at as since from staff s join users u on u.id = s.user_id
     where s.vendor_id = $1 order by s.created_at`,
    [shop.vendorId],
  );
  return rows.map((r) => ({ ...r, since: r.since.toISOString(), you: r.userId === you }));
}

/** People sign up first, so nobody ever has to be told a password. */
export async function addStaff(shop: Shop, actor: Actor, email: string, role: Role): Promise<void> {
  await shop.db.transaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>('select id from users where email = $1', [email]);
    if (!rows[0])
      throw new ShopError('NOT_FOUND', {
        message: 'Nobody has an account with that email yet. Ask them to create one on the site first.',
        fields: [{ field: 'email', message: 'No account with this email yet.' }],
      });
    await tx.query(
      'insert into staff (user_id, vendor_id, role) values ($1, $2, $3) on conflict (user_id, vendor_id) do update set role = excluded.role',
      [rows[0].id, shop.vendorId, role],
    );
    await record(tx, shop.vendorId, actor, {
      action: `Staff added as ${ROLE_INFO[role].label.toLowerCase()}`,
      entity: 'staff',
      entityId: rows[0].id,
    });
  });
}

/** Locks the owners first, so two people cannot each remove the other. */
async function keepAnOwner(tx: Queryable, vendorId: string, userId: string): Promise<void> {
  const { rows } = await tx.query<{ userId: string }>(
    `select user_id as "userId" from staff where vendor_id = $1 and role = 'owner' for update`,
    [vendorId],
  );
  if (rows.length === 1 && rows[0]!.userId === userId) throw new ShopError('LAST_OWNER');
}

/** `role` is null to take somebody off the team. */
export async function changeStaff(shop: Shop, actor: Actor, userId: string, role: Role | null): Promise<void> {
  await shop.db.transaction(async (tx) => {
    if (role !== 'owner') await keepAnOwner(tx, shop.vendorId, userId);
    const { count } = role
      ? await tx.query('update staff set role = $3 where user_id = $1 and vendor_id = $2', [userId, shop.vendorId, role])
      : await tx.query('delete from staff where user_id = $1 and vendor_id = $2', [userId, shop.vendorId]);
    if (count === 0) throw new ShopError('NOT_FOUND');
    await record(tx, shop.vendorId, actor, {
      action: role ? `Role changed to ${ROLE_INFO[role].label.toLowerCase()}` : 'Staff removed',
      entity: 'staff',
      entityId: userId,
    });
  });
}

export async function hasOwner(shop: Shop): Promise<boolean> {
  const { rows } = await shop.db.query(
    `select 1 from staff s join users u on u.id = s.user_id where s.vendor_id = $1 and s.role = 'owner' and not u.demo limit 1`,
    [shop.vendorId],
  );
  return rows.length > 0;
}

/** Makes the first owner. After that, owners add each other. */
export async function claimShop(shop: Shop, actor: Actor): Promise<void> {
  await shop.db.transaction(async (tx) => {
    await tx.query('select id from vendors where id = $1 for update', [shop.vendorId]);
    if (await hasOwner({ ...shop, db: { ...shop.db, query: tx.query.bind(tx) } })) throw new ShopError('NOT_ALLOWED');
    await tx.query(
      `insert into staff (user_id, vendor_id, role) values ($1, $2, 'owner') on conflict (user_id, vendor_id) do update set role = 'owner'`,
      [actor.id, shop.vendorId],
    );
    await record(tx, shop.vendorId, actor, { action: 'Shop claimed by its first owner', entity: 'staff', entityId: actor.id });
  });
}

/** A made-up member of staff, for looking around a shop that keeps nothing. */
export async function demoUser(shop: Shop, role: Role): Promise<string> {
  const email = `demo-${role}@rackfit.test`;
  const label = ROLE_INFO[role].label;
  await shop.db.query('insert into users (id, email, name, demo) values ($1, $2, $3, true) on conflict (email) do nothing', [
    newId('usr'),
    email,
    `Demo ${label.toLowerCase()}`,
  ]);
  const { rows } = await shop.db.query<{ id: string }>('select id from users where email = $1', [email]);
  await shop.db.query(
    'insert into staff (user_id, vendor_id, role) values ($1, $2, $3) on conflict (user_id, vendor_id) do update set role = excluded.role',
    [rows[0]!.id, shop.vendorId, role],
  );
  return rows[0]!.id;
}

export async function readAudit(
  shop: Shop,
  { page, size }: { page: number; size: number },
): Promise<{ rows: z.output<typeof auditRowSchema>[]; total: number }> {
  const [found, count] = await Promise.all([
    shop.db.query<Omit<z.output<typeof auditRowSchema>, 'at'> & { at: Date }>(
      `select id, actor, action, entity, entity_id as "entityId", reason, created_at as at from audit
       where vendor_id = $1 order by id desc limit $2 offset $3`,
      [shop.vendorId, size, page * size],
    ),
    shop.db.query<{ total: number }>('select count(*)::int as total from audit where vendor_id = $1', [shop.vendorId]),
  ]);
  return { rows: found.rows.map((r) => ({ ...r, at: r.at.toISOString() })), total: count.rows[0]?.total ?? 0 };
}
