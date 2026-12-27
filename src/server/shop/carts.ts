import type { AddLines, Added, Cart, CartLine } from '../../domain/shop/contract/cart.ts';
import { MAX_QUANTITY } from '../../domain/shop/contract/cart.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import type { Queryable } from '../db/types.ts';
import { hashToken, newId } from './ids.ts';
import type { Shop } from './shop.ts';

/** Whose cart it is: somebody signed in, or whoever holds the cookie. */
export interface Holder {
  userId: string | null;
  token: string | null;
}

export interface CartRef {
  id: string;
  version: number;
}

export async function findCart(db: Queryable, holder: Holder): Promise<CartRef | null> {
  const { rows } = holder.userId
    ? await db.query<CartRef>('select id, version from carts where user_id = $1', [holder.userId])
    : holder.token
      ? await db.query<CartRef>('select id, version from carts where token_hash = $1 and user_id is null', [
          hashToken(holder.token),
        ])
      : { rows: [] };
  return rows[0] ?? null;
}

export async function ensureCart(db: Queryable, holder: Holder): Promise<CartRef> {
  const found = await findCart(db, holder);
  if (found) return found;
  if (!holder.userId && !holder.token) throw new ShopError('INTERNAL');
  await db.query('insert into carts (id, token_hash, user_id) values ($1, $2, $3) on conflict do nothing', [
    newId('crt'),
    holder.userId ? null : hashToken(holder.token!),
    holder.userId,
  ]);
  return (await findCart(db, holder))!;
}

const touch = (db: Queryable, id: string) =>
  db.query('update carts set version = version + 1, updated_at = now() where id = $1', [id]);

interface LineRow extends Omit<CartLine, 'design' | 'problem'> {
  designId: string;
  revision: number | null;
  feeKobo: number;
  previewId: string | null;
  forSale: boolean;
}

function problemWith(line: LineRow): string | null {
  if (!line.forSale) return 'No longer for sale. Remove it to continue.';
  if (line.left <= 0) return 'Sold out. Remove it, or pick another size or colour.';
  if (line.left < line.quantity) return `Only ${line.left} left. Lower the quantity to continue.`;
  if (line.designId && line.revision === null) return 'This design is no longer here. Remove it and add it again.';
  return null;
}

/** Pieces held by this cart's own unfinished payment are still this shopper's to buy. $1 is the cart. */
const OWN_HOLD = `coalesce((select sum(ol.quantity) from order_lines ol join orders o on o.id = ol.order_id
  where o.cart_id = $1 and o.holds_stock and ol.variant_id = v.id), 0)::int`;

/** The lines as the shop's records have them now. Nothing about price or name comes from the browser. */
export async function readLines(shop: Shop, db: Queryable, cartId: string): Promise<CartLine[]> {
  const { rows } = await db.query<LineRow>(
    `select l.id, l.quantity, l.design_id as "designId", v.id as "variantId", v.product_id as "productId", v.color_id as "colorId",
      v.size_id as "sizeId", v.sku, v.size_label as size, v.price_kobo as "unitKobo", v.stock - v.reserved + ${OWN_HOLD} as left,
      p.name, p.material, c.label as color, c.picture, d.revision, d.preview_id as "previewId", p.design_fee_kobo as "feeKobo",
      (v.active and p.status = 'published') as "forSale"
     from cart_lines l join variants v on v.id = l.variant_id join products p on p.id = v.product_id
     join product_colors c on c.product_id = v.product_id and c.id = v.color_id
     left join designs d on d.id = l.design_id
     where l.cart_id = $1 order by l.added_at, l.id`,
    [cartId],
  );
  return rows.map((row) => {
    const { designId, revision, feeKobo, previewId, forSale: _, ...line } = row;
    return {
      ...line,
      left: Math.max(0, line.left),
      design: designId
        ? { id: designId, revision: revision ?? 0, feeKobo, preview: previewId && shop.links.link(previewId, shop.now()) }
        : null,
      problem: problemWith(row),
    };
  });
}

export const EMPTY_CART: Cart = {
  version: 0,
  lines: [],
  count: 0,
  subtotalKobo: 0,
  customisationKobo: 0,
  ready: false,
  forgotten: false,
};

export async function readCart(shop: Shop, holder: Holder): Promise<Cart> {
  const cart = await findCart(shop.db, holder);
  if (!cart) return { ...EMPTY_CART, forgotten: holder.token !== null && !holder.userId };
  const lines = await readLines(shop, shop.db, cart.id);
  return {
    version: cart.version,
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalKobo: lines.reduce((sum, l) => sum + l.unitKobo * l.quantity, 0),
    customisationKobo: lines.reduce((sum, l) => sum + (l.design?.feeKobo ?? 0) * l.quantity, 0),
    ready: lines.length > 0 && lines.every((l) => l.problem === null),
    forgotten: false,
  };
}

/** Remembers a key. Returns false when it was used before, which means: already done. */
export async function firstTime(tx: Queryable, scope: string, key: string): Promise<boolean> {
  const { count } = await tx.query('insert into idempotency (scope, key) values ($1, $2) on conflict do nothing', [scope, key]);
  return count > 0;
}

/**
 * Puts pieces in the cart. The same piece with the same design is one line, so
 * nothing is ever listed twice. What cannot be sold is refused by name, and the
 * rest still goes in.
 */
export async function addLines(
  shop: Shop,
  holder: Holder,
  owner: string,
  input: Required<Pick<AddLines, 'lines' | 'key'>> & { how: 'add' | 'ensure' },
): Promise<Added> {
  const refused: Added['refused'] = [];
  await shop.db.transaction(async (tx) => {
    const cart = await ensureCart(tx, holder);
    if (!(await firstTime(tx, `cart:${cart.id}`, input.key))) return;
    for (const wanted of input.lines) {
      const designId = wanted.designId ?? '';
      const asked = wanted.quantity ?? 1;
      const { rows } = await tx.query<{ name: string; left: number; forSale: boolean; inCart: number | null; productId: string }>(
        `select p.name || ', ' || c.label || ', ' || v.size_label as name, v.stock - v.reserved as left, v.product_id as "productId",
          (v.active and p.status = 'published') as "forSale",
          (select quantity from cart_lines where cart_id = $2 and variant_id = v.id and design_id = $3) as "inCart"
         from variants v join products p on p.id = v.product_id
         join product_colors c on c.product_id = v.product_id and c.id = v.color_id where v.id = $1 and v.vendor_id = $4`,
        [wanted.variantId, cart.id, designId, shop.vendorId],
      );
      const found = rows[0];
      const refuse = (reason: string) => refused.push({ variantId: wanted.variantId, name: found?.name ?? 'This piece', reason });
      if (!found?.forSale) {
        refuse('It is not for sale right now.');
        continue;
      }
      if (designId) {
        const { rows: designs } = await tx.query('select 1 from designs where id = $1 and owner = $2 and product_id = $3', [
          designId,
          owner,
          found.productId,
        ]);
        if (designs.length === 0) {
          refuse('Its design was not saved. Open the design page and add it again.');
          continue;
        }
      }
      const had = found.inCart ?? 0;
      const quantity = input.how === 'ensure' ? Math.max(had, asked) : had + asked;
      if (found.left <= 0) refuse('It is sold out.');
      else if (quantity > found.left) refuse(`Only ${found.left} left${had ? `, and you have ${had} in your cart` : ''}.`);
      else if (quantity > MAX_QUANTITY) refuse(`You can buy up to ${MAX_QUANTITY} of one piece.`);
      else
        await tx.query(
          `insert into cart_lines (id, cart_id, variant_id, design_id, quantity) values ($1, $2, $3, $4, $5)
           on conflict (cart_id, variant_id, design_id) do update set quantity = excluded.quantity`,
          [newId('lin'), cart.id, wanted.variantId, designId, quantity],
        );
    }
    await touch(tx, cart.id);
  });
  return { cart: await readCart(shop, holder), refused };
}

export async function changeLine(shop: Shop, holder: Holder, lineId: string, quantity: number): Promise<Cart> {
  await shop.db.transaction(async (tx) => {
    const cart = await findCart(tx, holder);
    if (!cart) throw new ShopError('NOT_FOUND');
    if (quantity === 0) {
      await tx.query('delete from cart_lines where id = $1 and cart_id = $2', [lineId, cart.id]);
    } else {
      const { rows } = await tx.query<{ left: number; had: number }>(
        `select v.stock - v.reserved as left, l.quantity as had from cart_lines l join variants v on v.id = l.variant_id
         where l.id = $1 and l.cart_id = $2`,
        [lineId, cart.id],
      );
      if (!rows[0]) throw new ShopError('NOT_FOUND');
      // Taking some away is always fine, even when too few are left.
      if (quantity > rows[0].had && quantity > rows[0].left)
        throw new ShopError('NOT_ENOUGH_STOCK', { message: `Only ${Math.max(0, rows[0].left)} left.` });
      await tx.query('update cart_lines set quantity = $3 where id = $1 and cart_id = $2', [lineId, cart.id, quantity]);
    }
    await touch(tx, cart.id);
  });
  return readCart(shop, holder);
}

/** Moves what a guest put in the cart into the account they just signed in to. */
export async function adoptCart(shop: Shop, token: string | null, userId: string): Promise<void> {
  if (!token) return;
  await shop.db.transaction(async (tx) => {
    const guest = await findCart(tx, { token, userId: null });
    await tx.query('update designs set owner = $1 where owner = $2', [userId, hashToken(token)]);
    if (!guest) return;
    const own = await findCart(tx, { token: null, userId });
    if (!own) {
      await tx.query('update carts set user_id = $1, token_hash = null, version = version + 1 where id = $2', [userId, guest.id]);
      return;
    }
    await tx.query(
      `insert into cart_lines (id, cart_id, variant_id, design_id, quantity)
       select id || '-m', $1, variant_id, design_id, quantity from cart_lines where cart_id = $2
       on conflict (cart_id, variant_id, design_id) do update set quantity = greatest(cart_lines.quantity, excluded.quantity)`,
      [own.id, guest.id],
    );
    await tx.query('delete from carts where id = $1', [guest.id]);
    await touch(tx, own.id);
  });
}
