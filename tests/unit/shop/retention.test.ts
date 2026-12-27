import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { DesignDocument } from '@/domain/shop/contract';
import { logIn, openSession, register, whoIs } from '@/server/shop/accounts';
import { readOrder } from '@/server/shop/orders';
import { saveDesign } from '@/server/shop/designs';
import { removeAccount, tidy } from '@/server/shop/retention';
import { settle } from '@/server/shop/settle';
import { guest, openBench, order, ownerOf, put, TEE, type Bench } from './harness';

let bench: Bench;
let picture: Uint8Array;
beforeAll(async () => {
  bench = await openBench();
  picture = await sharp({ create: { width: 40, height: 40, channels: 4, background: '#7c5cff' } })
    .png()
    .toBuffer();
}, 60_000);
afterAll(() => bench.shop.db.close());

const count = async (table: string): Promise<number> =>
  (await bench.shop.db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0]!.n;
const later = (days: number) => (bench.clock.now = new Date(bench.clock.now.getTime() + days * 86_400_000));
const design = (owner: string) => {
  const document: DesignDocument = { areaVersion: 1, sides: { front: { marks: [] } } };
  return saveDesign(bench.shop, {
    owner,
    productId: 'anchor-tee',
    parentId: null,
    document,
    artwork: { front: picture },
    preview: picture,
  });
};

describe('what is kept', () => {
  it('is what was paid for, and nothing a guest left behind', async () => {
    const { shop, payments } = bench;
    const [buyer, leaver] = [guest('buyer'), guest('leaver')];
    const bought = await design(ownerOf(buyer));
    await put(shop, buyer, TEE, 1, bought.id);
    const paid = await order(shop, buyer);
    await settle(shop, payments.succeed());
    await design(ownerOf(leaver));
    await put(shop, leaver, TEE);
    const unpaid = await order(shop, leaver);
    payments.answers.set(payments.started.at(-1)!, { state: 'failed' });
    await settle(shop, payments.started.at(-1)!);

    // The rows carry the real time, so the shop's clock is moved well past it.
    await tidy(shop);
    const before = { designs: await count('designs'), carts: await count('carts') };
    expect(before).toEqual({ designs: 2, carts: 2 });
    bench.clock.now = new Date();
    later(120);
    await tidy(shop);

    expect({ designs: await count('designs'), media: await count('media'), carts: await count('carts') }).toEqual({
      designs: 1,
      media: 2,
      carts: 0,
    });
    expect(await readOrder(shop, { token: paid.order }, true)).toMatchObject({ email: 'ada@example.com' });
    const forgotten = await readOrder(shop, { token: unpaid.order }, true);
    expect(forgotten).toMatchObject({ name: 'Removed', email: '', address: { street: 'Removed', state: 'Lagos' } });
  });
});

describe('deleting an account', () => {
  it('needs the password, ends every sign-in, and leaves paid orders with the shop', async () => {
    const { shop, payments } = bench;
    const login = { email: 'leaver@example.com', password: 'a long password' };
    const id = await register(shop, { name: 'Leaver', ...login });
    const session = await openSession(shop, id);
    const holder = { userId: id, token: null };
    await put(shop, holder, TEE);
    const { order: token } = await order(shop, holder);
    await settle(shop, payments.succeed());
    await put(shop, holder, TEE, 1, (await design(id)).id);

    await expect(removeAccount(shop, id, 'a wrong password')).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(await whoIs(shop, session)).not.toBeNull();
    const designs = await count('designs');
    await removeAccount(shop, id, login.password);
    expect(await whoIs(shop, session)).toBeNull();
    await expect(logIn(shop, login)).rejects.toMatchObject({ code: 'WRONG_LOGIN' });
    expect(await count('designs')).toBe(designs - 1);
    expect(await readOrder(shop, { token }, false)).toMatchObject({ paymentStatus: 'paid' });
  });

  it('is refused to the only owner of the shop', async () => {
    const { shop } = bench;
    const id = await register(shop, { name: 'Owner', email: 'only-owner@example.com', password: 'a long password' });
    await shop.db.query(`delete from staff`);
    await shop.db.query(`insert into staff (user_id, vendor_id, role) values ($1, $2, 'owner')`, [id, shop.vendorId]);
    await expect(removeAccount(shop, id, 'a long password')).rejects.toMatchObject({ code: 'LAST_OWNER' });
  });
});
