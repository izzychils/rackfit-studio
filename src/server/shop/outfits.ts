import type { SavedOutfit } from '../../domain/shop/contract/outfit.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import type { Shop } from './shop.ts';

type Row = SavedOutfit & { revision: number };

export async function readOutfit(shop: Shop, userId: string): Promise<Row | null> {
  const { rows } = await shop.db.query<Row>('select revision, slots, body from outfits where user_id = $1', [userId]);
  return rows[0] ?? null;
}

/** Saves an outfit made from a known revision. An older tab cannot undo a newer one. */
export async function saveOutfit(shop: Shop, userId: string, input: Row): Promise<Row> {
  const { rows } = await shop.db.query<Row>(
    `insert into outfits (user_id, revision, slots, body) values ($1, 1, $3::jsonb, $4::jsonb)
     on conflict (user_id) do update set revision = outfits.revision + 1, slots = excluded.slots, body = excluded.body, updated_at = now()
     where outfits.revision = $2 returning revision, slots, body`,
    [userId, input.revision, JSON.stringify(input.slots), input.body ? JSON.stringify(input.body) : null],
  );
  if (!rows[0]) throw new ShopError('OUTFIT_CHANGED', { detail: { outfit: await readOutfit(shop, userId) } });
  return rows[0];
}
