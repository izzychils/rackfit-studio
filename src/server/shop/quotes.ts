import type { DeliveryChoice, Quote, QuoteBody } from '../../domain/shop/contract/checkout.ts';
import { coversState, deliveryWindow, type DeliveryPolicy } from '../../domain/shop/delivery.ts';
import { ShopError } from '../../domain/shop/errors.ts';
import { CURRENCY, formatKobo } from '../../domain/shop/money.ts';
import { totalsOf, type Discount, type TaxRule } from '../../domain/shop/pricing.ts';
import type { NigerianState } from '../../domain/shop/states.ts';
import type { Queryable } from '../db/types.ts';
import { findCart, readLines, type CartRef, type Holder } from './carts.ts';
import { newId } from './ids.ts';
import { STORE, type Shop } from './shop.ts';

const QUOTE_MINUTES = 15;

export interface Wish {
  state: NigerianState;
  deliveryId: string | null;
  code: string | null;
}

async function policies(shop: Shop, db: Queryable): Promise<DeliveryPolicy[]> {
  const [{ rows }, closed] = await Promise.all([
    db.query<Omit<DeliveryPolicy, 'blackout'>>(
      `select id, name, states, fee_kobo as "feeKobo", min_days as "minDays", max_days as "maxDays", cutoff_hour as "cutoffHour"
       from delivery_policies where vendor_id = $1 and active order by fee_kobo, position`,
      [shop.vendorId],
    ),
    db.query<{ day: string }>('select day from closed_days where vendor_id = $1', [shop.vendorId]),
  ]);
  const blackout = closed.rows.map((r) => r.day);
  return rows.map((r) => ({ ...r, blackout }));
}

async function findDiscount(
  shop: Shop,
  db: Queryable,
  code: string | null,
  subtotal: number,
): Promise<[Discount | null, string | null]> {
  if (!code) return [null, null];
  const { rows } = await db.query<Discount>(
    `select code, percent, amount_kobo as "amountKobo", minimum_kobo as "minimumKobo" from discounts
     where vendor_id = $1 and code = $2 and active and (max_uses is null or used < max_uses) and (ends_at is null or ends_at > $3)`,
    [shop.vendorId, code, shop.now()],
  );
  const found = rows[0];
  if (!found) return [null, 'That code is not in use.'];
  if (subtotal < found.minimumKobo) return [null, `That code works from ${formatKobo(found.minimumKobo)} of pieces.`];
  return [found, null];
}

async function readTax(db: Queryable): Promise<TaxRule> {
  const { rows } = await db.query<TaxRule>(
    'select tax_basis_points as "basisPoints", tax_included as included from stores where id = $1',
    [STORE],
  );
  return rows[0] ?? { basisPoints: 0, included: true };
}

/** Works everything out from the shop's own records. The browser only says where to, how fast, and which code. */
export async function priceCart(
  shop: Shop,
  db: Queryable,
  cart: CartRef,
  wish: Wish,
): Promise<{ body: QuoteBody; choices: DeliveryChoice[]; codeProblem: string | null }> {
  const lines = await readLines(shop, db, cart.id);
  if (lines.length === 0) throw new ShopError('CART_EMPTY');
  const blocked = lines.find((l) => l.problem);
  if (blocked)
    throw new ShopError('VARIANT_UNAVAILABLE', {
      message: `${blocked.name}, ${blocked.color}, ${blocked.size}: ${blocked.problem}`,
    });

  const designed = lines.filter((l) => l.design).map((l) => l.productId);
  const making = designed.length
    ? await db.query<{ days: number }>('select max(design_days) as days from products where id = any($1::text[])', [designed])
    : null;
  const makingDays = making?.rows[0]?.days ?? 0;

  const now = shop.now();
  const choices = (await policies(shop, db))
    .filter((p) => coversState(p, wish.state))
    .map((p) => ({ id: p.id, name: p.name, feeKobo: p.feeKobo, ...deliveryWindow(p, now, makingDays) }));
  const delivery = choices.find((c) => c.id === wish.deliveryId) ?? choices[0];
  if (!delivery) throw new ShopError('NO_DELIVERY', { fields: [{ field: 'state', message: 'We do not deliver there yet.' }] });

  const priced = lines.map((l) => ({ unitKobo: l.unitKobo, designFeeKobo: l.design?.feeKobo ?? 0, quantity: l.quantity }));
  const subtotal = priced.reduce((sum, l) => sum + l.unitKobo * l.quantity, 0);
  const [discount, codeProblem] = await findDiscount(shop, db, wish.code, subtotal);
  const tax = await readTax(db);
  return {
    body: {
      cartVersion: cart.version,
      currency: CURRENCY,
      lines,
      state: wish.state,
      delivery,
      makingDays,
      code: discount?.code ?? null,
      tax,
      totals: totalsOf(priced, delivery.feeKobo, discount, tax),
    },
    choices,
    codeProblem,
  };
}

export async function makeQuote(shop: Shop, holder: Holder, wish: Wish): Promise<Quote> {
  const cart = await findCart(shop.db, holder);
  if (!cart) throw new ShopError('CART_EMPTY');
  const { body, choices, codeProblem } = await priceCart(shop, shop.db, cart, wish);
  const id = newId('quo');
  const expires = new Date(shop.now().getTime() + QUOTE_MINUTES * 60_000);
  await shop.db.query('insert into quotes (id, cart_id, body, expires_at) values ($1, $2, $3::jsonb, $4)', [
    id,
    cart.id,
    JSON.stringify(body),
    expires,
  ]);
  return { ...body, id, expiresAt: expires.toISOString(), choices, codeProblem };
}

/** The parts somebody agreed to. Signed picture links and stock counts may differ without changing the deal. */
export const dealOf = (q: QuoteBody): string =>
  JSON.stringify([
    q.lines.map((l) => [l.variantId, l.quantity, l.unitKobo, l.design?.id ?? '', l.design?.feeKobo ?? 0]),
    [q.delivery.id, q.delivery.feeKobo, q.delivery.from, q.delivery.to],
    [q.code, q.currency],
    // Spelled out, because the database hands objects back with their keys in another order.
    [
      q.totals.subtotalKobo,
      q.totals.customisationKobo,
      q.totals.discountKobo,
      q.totals.shippingKobo,
      q.totals.taxKobo,
      q.totals.totalKobo,
    ],
  ]);
