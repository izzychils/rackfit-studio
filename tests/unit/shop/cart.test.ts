import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { merge, withSamplePrices, type FeedProduct } from '@/domain/catalog/feed';
import { hashPassword, checkPassword, logIn, openSession, register, whoIs } from '@/server/shop/accounts';
import { addLines, adoptCart, readCart } from '@/server/shop/carts';
import { listFeed, scarceStock, takeFromApi, untouchedFeed } from '@/server/shop/catalogue';
import { saveDesign } from '@/server/shop/designs';
import { saveOutfit } from '@/server/shop/outfits';
import { guest, openBench, order, ownerOf, put, setStock, TEE, type Bench } from './harness';

let bench: Bench;
beforeAll(async () => {
  bench = await openBench();
  await setStock(bench.shop, TEE, 10);
}, 60_000);
afterAll(() => bench.shop.db.close());

const MARK = { kind: 'text' as const, x: 0.5, y: 0.4, width: 0.6, height: 0.2, angle: 0, layer: 0 };
const art = () =>
  sharp({ create: { width: 60, height: 72, channels: 4, background: '#6747e0' } })
    .png()
    .toBuffer();

describe('the cart', () => {
  it('keeps one line per piece and design, and counts a repeated request once', async () => {
    const { shop } = bench;
    const me = guest('repeat');
    const request = { lines: [{ variantId: TEE, quantity: 1, designId: '' }], how: 'add' as const, key: 'same-key-1' };
    await addLines(shop, me, ownerOf(me), request);
    await addLines(shop, me, ownerOf(me), request);
    expect(await readCart(shop, me)).toMatchObject({ count: 1, lines: [{ quantity: 1 }] });
    await put(shop, me, TEE);
    expect(await readCart(shop, me)).toMatchObject({ count: 2, lines: [{ quantity: 2 }] });
    // An outfit that is already in the cart changes nothing.
    await addLines(shop, me, ownerOf(me), { ...request, how: 'ensure', key: 'same-key-2' });
    expect((await readCart(shop, me)).count).toBe(2);
  });

  it('adds what it can and names what it cannot', async () => {
    const { shop } = bench;
    const me = guest('partial');
    await setStock(shop, 'drift-jean.rinse.m', 0);
    const { cart, refused } = await addLines(shop, me, ownerOf(me), {
      lines: [{ variantId: TEE }, { variantId: 'drift-jean.rinse.m' }, { variantId: 'made.up.piece' }].map((l) => ({
        ...l,
        quantity: 1,
        designId: '',
      })),
      how: 'ensure',
      key: 'partial-key',
    });
    expect(cart.count).toBe(1);
    expect(refused.map((r) => r.reason)).toEqual(['It is sold out.', 'It is not for sale right now.']);
  });

  it('comes along when a guest signs in', async () => {
    const { shop } = bench;
    const me = guest('comes-along');
    await put(shop, me, TEE, 2);
    const userId = await register(shop, { name: 'Ada', email: 'ada@example.com', password: 'long enough' });
    await adoptCart(shop, 'comes-along', userId);
    expect(await readCart(shop, { userId, token: null })).toMatchObject({ count: 2 });
    expect(await readCart(shop, me)).toMatchObject({ count: 0, forgotten: true });
    await put(shop, guest('second'), TEE, 3);
    await adoptCart(shop, 'second', userId);
    expect(await readCart(shop, { userId, token: null })).toMatchObject({ count: 3, lines: [{ quantity: 3 }] });
  });
});

describe('designs', () => {
  const base = { productId: 'anchor-tee', parentId: null, preview: null };
  it('carry a fee, extra days and their own line', async () => {
    const { shop } = bench;
    const me = guest('designer');
    const saved = await saveDesign(shop, {
      ...base,
      owner: ownerOf(me),
      document: { areaVersion: 1, sides: { front: { marks: [MARK] } } },
      artwork: { front: await art() },
    });
    expect(saved).toMatchObject({ revision: 1, feeKobo: 350_000, makingDays: 2 });
    await put(shop, me, TEE);
    await put(shop, me, TEE, 1, saved.id);
    expect(await readCart(shop, me)).toMatchObject({
      customisationKobo: 350_000,
      lines: [{ design: null }, { design: { id: saved.id } }],
    });
    const { quote } = await order(shop, me);
    expect(quote).toMatchObject({ makingDays: 2, totals: { customisationKobo: 350_000 } });

    const next = await saveDesign(shop, {
      ...base,
      parentId: saved.id,
      owner: ownerOf(me),
      document: { areaVersion: 1, sides: { back: { marks: [MARK] } } },
      artwork: { back: await art() },
    });
    expect(next).toMatchObject({ revision: 2 });
    expect(next.id).not.toBe(saved.id);
    // Somebody else cannot order it.
    expect((await put(shop, guest('thief'), TEE, 1, saved.id)).refused).toHaveLength(1);
  });

  it('are refused outside the print area, on the wrong piece, or as something that is no picture', async () => {
    const { shop } = bench;
    const document = (x: number) => ({ areaVersion: 1 as const, sides: { front: { marks: [{ ...MARK, x }] } } });
    const send = async (over: object) =>
      saveDesign(shop, { ...base, owner: 'me', document: document(0.5), artwork: { front: await art() }, ...over });
    await expect(send({ document: document(0.8) })).rejects.toMatchObject({ code: 'OUTSIDE_PRINT_AREA' });
    await expect(send({ productId: 'drift-jean' })).rejects.toMatchObject({ code: 'DESIGN_NOT_OFFERED' });
    const script = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
    await expect(send({ artwork: { front: script } })).rejects.toMatchObject({ code: 'BAD_PICTURE' });
  });
});

describe('accounts and outfits', () => {
  it('keeps passwords unreadable and sessions revocable', async () => {
    const { shop } = bench;
    const stored = await hashPassword('correct horse');
    expect(stored).not.toContain('horse');
    expect(await checkPassword('correct horse', stored)).toBe(true);
    expect(await checkPassword('wrong horse', stored)).toBe(false);
    expect(await checkPassword('anything', null)).toBe(false);
    const id = await register(shop, { name: 'Bo', email: 'bo@example.com', password: 'long enough' });
    await expect(register(shop, { name: 'Bo', email: 'bo@example.com', password: 'long enough' })).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
    });
    await expect(logIn(shop, { email: 'bo@example.com', password: 'nope' })).rejects.toMatchObject({ code: 'WRONG_LOGIN' });
    const token = await openSession(shop, id);
    expect(await whoIs(shop, token)).toMatchObject({ email: 'bo@example.com', role: null });
    expect(await whoIs(shop, 'made-up')).toBeNull();
  });

  it('does not let an older tab overwrite a newer outfit', async () => {
    const { shop } = bench;
    const id = await register(shop, { name: 'Cy', email: 'cy@example.com', password: 'long enough' });
    const top = (productId: string) => ({ slots: { upper: { productId, colorId: 'chalk' } }, body: null });
    expect(await saveOutfit(shop, id, { ...top('a'), revision: 0 })).toMatchObject({ revision: 1 });
    expect(await saveOutfit(shop, id, { ...top('b'), revision: 1 })).toMatchObject({ revision: 2 });
    await expect(saveOutfit(shop, id, { ...top('c'), revision: 1 })).rejects.toMatchObject({
      code: 'OUTFIT_CHANGED',
      detail: { outfit: { revision: 2, slots: { upper: { productId: 'b' } } } },
    });
  });
});

describe('the catalogue', () => {
  it('starts out as the pieces this site was made with', async () => {
    const fresh = await openBench();
    expect(await listFeed(fresh.shop, wardrobe)).toEqual(untouchedFeed(wardrobe));
    const scarce = await scarceStock(fresh.shop);
    expect(Object.values(scarce).every((n) => n <= 5)).toBe(true);
    await fresh.shop.db.close();
  }, 60_000);

  it('sells what the API lists at the price the page shows, also before a price was set there', async () => {
    const { shop } = await openBench();
    const priceOf = async (id: string) =>
      (await shop.db.query<{ kobo: number }>('select price_kobo as kobo from variants where product_id = $1 and active', [id]))
        .rows[0]?.kobo;
    const own = untouchedFeed(wardrobe);
    const extra: FeedProduct = { ...own[0]!, id: 'made-elsewhere', name: 'Made Elsewhere', price: 9000 };
    // A list with none of our pieces in it says nothing about ours.
    await takeFromApi(shop, wardrobe, [extra]);
    expect(await listFeed(shop, wardrobe)).toHaveLength(own.length + 1);

    const listed = own.slice(0, 3).map((p, i) => ({ ...p, price: i === 0 ? 48_500 : null, sample: false }));
    const feed = withSamplePrices(wardrobe, listed);
    await takeFromApi(shop, wardrobe, feed);
    expect(await priceOf(listed[0]!.id)).toBe(4_850_000);
    expect(await priceOf(listed[1]!.id)).toBe(own[1]!.price! * 100);
    const shown = merge(wardrobe, feed).products;
    const sold = await listFeed(shop, wardrobe);
    expect(sold.map((p) => [p.id, p.price, p.sample])).toEqual(shown.map((p) => [p.id, p.price.amount, p.price.placeholder]));
    await shop.db.close();
  }, 60_000);
});
