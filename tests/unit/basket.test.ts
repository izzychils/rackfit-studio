import { beforeEach, describe, expect, it, vi } from 'vitest';
import { wardrobe } from '@/content';
import { basketCart, basketSchema, withQuantity, type Basket, type Wanted } from '@/domain/shop/basket';
import { EMPTY_CART, variantKey, type Cart, type CartLine } from '@/domain/shop/cart';
import { basket, fillBasket, moveBasket } from '@/features/cart/basket';
import { ApiFailure } from '@/lib/api';

const TEE: Wanted = { productId: 'anchor-tee', colorId: 'chalk', sizeId: 'm', name: 'Anchor Tee' };
const JEAN: Wanted = { productId: 'drift-jean', colorId: 'rinse', sizeId: 'm', name: 'Drift Jean' };
const CAP: Wanted = { productId: 'signal-cap', colorId: 'ink', sizeId: 'one-size', name: 'Signal Cap' };

/** An account's cart that lives here, with as many of each piece as the shop has. */
const shop = vi.hoisted(() => ({
  lines: [] as { key: string; quantity: number }[],
  left: {} as Record<string, number>,
  down: '',
}));
vi.mock('@/features/cart/api', () => {
  const key = (p: Wanted) => `${p.productId}.${p.colorId}.${p.sizeId}`;
  const reply = () => {
    const lines = shop.lines.map(({ key: id, quantity }) => {
      const [productId, colorId, sizeId] = id.split('.');
      return { id, productId, colorId, sizeId, quantity } as CartLine;
    });
    return { ...EMPTY_CART, lines } satisfies Cart;
  };
  const check = async (id: string, quantity: number) => {
    const { ApiFailure: Failure } = await import('@/lib/api');
    if (shop.down === id) throw new Failure(0, 'The connection dropped.');
    const left = shop.left[id] ?? 20;
    if (left < quantity)
      throw new Failure(409, left ? `Only ${left} left.` : 'This has just sold out.', {
        code: left ? 'NOT_ENOUGH' : 'SOLD_OUT',
        in_stock: left,
      });
  };
  return {
    cartApi: {
      read: async () => reply(),
      add: async (piece: Wanted, quantity: number) => {
        await check(key(piece), quantity);
        shop.lines.push({ key: key(piece), quantity });
        return reply();
      },
      change: async (id: string, quantity: number) => {
        await check(id, quantity);
        shop.lines.find((l) => l.key === id)!.quantity = quantity;
        return reply();
      },
    },
  };
});

const pick = (...pieces: [Wanted, number][]) =>
  basket.write(pieces.reduce<Basket>((all, [piece, n]) => withQuantity(all, piece, n), []));

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
  Object.assign(shop, { lines: [], left: {}, down: '' });
});

describe('a basket without an account', () => {
  it('counts pieces, and pressing for a whole outfit twice adds nothing', () => {
    fillBasket([TEE], 'add');
    fillBasket([TEE], 'add');
    fillBasket([TEE, JEAN], 'ensure');
    expect(basket.read().map((i) => [i.name, i.quantity])).toEqual([
      ['Anchor Tee', 2],
      ['Drift Jean', 1],
    ]);
  });

  it('shows what the shop asks now, and never remembers a price', () => {
    pick([TEE, 2], [JEAN, 1]);
    const cart = basketCart(basket.read(), (id) => wardrobe.find(id));
    const price = (id: string) => wardrobe.find(id)!.price.amount;
    expect(cart).toMatchObject({
      count: 3,
      total: 2 * price('anchor-tee') + price('drift-jean'),
      ready: true,
      deliveryFee: null,
    });
    expect(localStorage.getItem('rackfit.basket')).not.toMatch(/price|amount/);
  });

  it('says what cannot be bought any more, and leaves it out of the sum', () => {
    pick([TEE, 3], [{ ...CAP, productId: 'long-gone' }, 1]);
    const tee = { ...wardrobe.find('anchor-tee')!, stock: { chalk: { m: 2 } } };
    const cart = basketCart(basket.read(), (id) => (id === tee.id ? tee : undefined));
    expect(cart.lines.map((l) => l.problem)).toEqual(['Only 2 left.', 'This is not for sale any more.']);
    expect(cart).toMatchObject({ total: 0, ready: false });
  });

  it('ignores anything in storage that is not a basket', () => {
    localStorage.setItem('rackfit.basket', '[{"productId":"x","quantity":-4}]');
    expect(basket.read()).toEqual([]);
    expect(basketSchema.safeParse([{ ...TEE, quantity: 1, refused: null }]).success).toBe(true);
  });
});

describe('signing in with a basket', () => {
  it('brings every piece with its number, and empties the basket', async () => {
    pick([TEE, 2], [JEAN, 1]);
    const { landed, left } = await moveBasket();
    expect(shop.lines).toEqual([
      { key: variantKey(TEE), quantity: 2 },
      { key: variantKey(JEAN), quantity: 1 },
    ]);
    expect(landed).toEqual([variantKey(TEE), variantKey(JEAN)]);
    expect(left).toEqual([]);
  });

  it('keeps the larger number of a piece that the account had already', async () => {
    shop.lines = [
      { key: variantKey(TEE), quantity: 3 },
      { key: variantKey(JEAN), quantity: 1 },
    ];
    pick([TEE, 1], [JEAN, 2]);
    await moveBasket();
    expect(shop.lines.map((l) => l.quantity)).toEqual([3, 2]);
  });

  it('brings what there is of a piece that is running out, and says so', async () => {
    shop.left[variantKey(TEE)] = 2;
    pick([TEE, 5]);
    const { notes, left } = await moveBasket();
    expect(shop.lines).toEqual([{ key: variantKey(TEE), quantity: 2 }]);
    expect(notes).toEqual(['Only 2 of Anchor Tee were left, so 2 went in.']);
    expect(left).toEqual([]);
  });

  it('keeps what the shop refuses, with the reason, until somebody asks again', async () => {
    shop.left[variantKey(TEE)] = 0;
    pick([TEE, 1], [JEAN, 1]);
    const { left } = await moveBasket();
    expect(left).toMatchObject([{ name: 'Anchor Tee', refused: 'This has just sold out.' }]);
    shop.left = {};
    expect((await moveBasket()).left).toHaveLength(1);
    expect((await moveBasket(true)).left).toEqual([]);
    expect(shop.lines).toHaveLength(2);
  });

  it('loses nothing when the connection drops half-way, and doubles nothing afterwards', async () => {
    pick([TEE, 2], [JEAN, 1], [CAP, 1]);
    shop.down = variantKey(JEAN);
    await expect(moveBasket()).rejects.toBeInstanceOf(ApiFailure);
    expect(basket.read().map((i) => i.name)).toEqual(['Drift Jean', 'Signal Cap']);
    shop.down = '';
    await moveBasket();
    expect(shop.lines.map((l) => l.quantity)).toEqual([2, 1, 1]);
    expect(basket.read()).toEqual([]);
  });
});
