import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import type { createProductSchema } from '@/domain/shop/contract';
import { can, PERMISSIONS, ROLES } from '@/domain/shop/roles';
import { changeEta, moveOrder } from '@/server/shop/admin/fulfil';
import { readOverview } from '@/server/shop/admin/overview';
import { createProduct, listProducts, readProduct, setProductStatus, updateProduct } from '@/server/shop/admin/products';
import { readAudit, addStaff, changeStaff, claimShop, listStaff } from '@/server/shop/admin/staff';
import { adjustStock, stockHistory, updateVariant } from '@/server/shop/admin/variants';
import { readShelf } from '@/server/shop/catalogue';
import { register } from '@/server/shop/accounts';
import { readOrder } from '@/server/shop/orders';
import { settle } from '@/server/shop/settle';
import { SYSTEM } from '@/server/shop/shop';
import { guest, openBench, order, put, setStock, stockOf, TEE, type Bench } from './harness';

let bench: Bench;
beforeAll(async () => {
  bench = await openBench();
}, 60_000);
afterAll(() => bench.shop.db.close());

const noShape = () => false;
const PIECE: z.output<typeof createProductSchema> = {
  id: 'test-shirt',
  name: 'Test Shirt',
  summary: '',
  material: 'Cotton',
  stretch: null,
  categoryId: 'tops',
  sizeSystem: 'alpha',
  measurementType: 'garment',
  sizes: [
    { id: 's', label: 'S', measurements: { chest: 100 } },
    { id: 'm', label: 'M', measurements: { chest: 106 } },
  ],
  colors: [{ id: 'red', label: 'Red', hex: '#cc2233', picture: null }],
  priceKobo: 900_000,
  design: { sides: [], widthCm: null, heightCm: null, feeKobo: 0, days: 0 },
};

describe('roles', () => {
  it('give away no more than each job needs', () => {
    const table = Object.fromEntries(ROLES.map((r) => [r, PERMISSIONS.filter((p) => can(r, p))]));
    expect(table).toEqual({
      owner: [...PERMISSIONS],
      admin: PERMISSIONS.filter((p) => p !== 'staff.write'),
      editor: ['catalog.read', 'catalog.write', 'stock.write'],
      fulfilment: ['orders.read', 'orders.fulfil'],
      support: ['orders.read'],
    });
  });

  it('leave a shop with at least one owner', async () => {
    const { shop } = bench;
    const id = await register(shop, { name: 'Ada', email: 'ada@example.com', password: 'long enough' });
    await claimShop(shop, { id, name: 'Ada' });
    await expect(claimShop(shop, { id, name: 'Ada' })).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await expect(changeStaff(shop, SYSTEM, id, null)).rejects.toMatchObject({ code: 'LAST_OWNER' });
    await expect(changeStaff(shop, SYSTEM, id, 'support')).rejects.toMatchObject({ code: 'LAST_OWNER' });
    await expect(addStaff(shop, SYSTEM, 'nobody@example.com', 'editor')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await listStaff(shop, id)).toMatchObject([{ name: 'Ada', role: 'owner', you: true }]);
  });
});

describe('products', () => {
  it('stay a draft until everything a buyer needs is there', async () => {
    const { shop } = bench;
    await createProduct(shop, SYSTEM, PIECE);
    const draft = await readProduct(shop, noShape, PIECE.id);
    expect(draft.variants.map((v) => v.sku)).toEqual(['RF-TEST-SHIRT-RED-S', 'RF-TEST-SHIRT-RED-M']);
    expect(draft.missing).toEqual(['a description', 'a picture for every colour', 'some stock']);
    const publish = (version: number) => setProductStatus(shop, SYSTEM, noShape, PIECE.id, { status: 'published', version });
    await expect(publish(draft.version)).rejects.toMatchObject({ code: 'NOT_READY' });
    await expect(readShelf(shop, PIECE.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    const { id: _, ...input } = PIECE;
    const colors = [{ ...PIECE.colors[0]!, picture: '/a.png' }];
    await updateProduct(shop, SYSTEM, PIECE.id, { ...input, summary: 'A shirt', colors, version: draft.version });
    await adjustStock(shop, SYSTEM, 'test-shirt.red.m', { change: 3, reason: 'Delivery received', note: '' });
    const ready = await readProduct(shop, noShape, PIECE.id);
    expect(ready.missing).toEqual([]);
    await publish(ready.version);
    expect(await listProducts(shop, noShape, { status: 'published', text: 'test shirt', category: 'all' })).toMatchObject([
      { id: PIECE.id, status: 'published', available: 3 },
    ]);
    // Now it hangs in the shop, with a size chart and a count for each size.
    expect(await readShelf(shop, PIECE.id)).toMatchObject({
      sizes: [{ id: 's' }, { id: 'm', measurements: { chest: 106 } }],
      variants: [
        { id: 'test-shirt.red.s', left: 0 },
        { id: 'test-shirt.red.m', left: 3, priceKobo: 900_000 },
      ],
    });
    await expect(createProduct(shop, SYSTEM, PIECE)).rejects.toMatchObject({ code: 'NAME_TAKEN' });
  });

  it('keep an old size on record, and refuse a change made from an old page', async () => {
    const { shop } = bench;
    const { id: _, ...input } = PIECE;
    const before = await readProduct(shop, noShape, PIECE.id);
    await updateProduct(shop, SYSTEM, PIECE.id, { ...input, sizes: [PIECE.sizes[1]!], version: before.version });
    const after = await readProduct(shop, noShape, PIECE.id);
    expect(after.chartVersion).toBe(before.chartVersion + 1);
    expect(after.variants.map((v) => [v.sizeId, v.active])).toEqual([
      ['s', false],
      ['m', true],
    ]);
    await expect(updateProduct(shop, SYSTEM, PIECE.id, { ...input, version: before.version })).rejects.toMatchObject({
      code: 'CHANGED_MEANWHILE',
    });
  });

  it('never share a SKU', async () => {
    const { shop } = bench;
    const { variants } = await readProduct(shop, noShape, 'anchor-tee');
    const [a, b] = variants;
    const change = { sku: b!.sku, priceKobo: a!.priceKobo, active: true, version: a!.version };
    await expect(updateVariant(shop, SYSTEM, a!.id, change)).rejects.toMatchObject({ code: 'SKU_TAKEN' });
  });
});

describe('stock', () => {
  it('cannot go below what is set aside, and says who changed it and why', async () => {
    const { shop } = bench;
    await setStock(shop, TEE, 4);
    const shopper = guest('stock');
    await put(shop, shopper, TEE, 3);
    await order(shop, shopper);
    const take = (change: number) => adjustStock(shop, SYSTEM, TEE, { change, reason: 'Damaged or lost', note: 'Torn' });
    await expect(take(-2)).rejects.toMatchObject({ code: 'NOT_ENOUGH_STOCK' });
    await take(-1);
    expect(await stockOf(shop, TEE)).toEqual({ stock: 3, reserved: 3 });
    expect((await stockHistory(shop, TEE))[0]).toMatchObject({ change: -1, stockAfter: 3, note: 'Torn', actor: SYSTEM.name });
    expect((await readAudit(shop, { page: 0, size: 5 })).rows[0]).toMatchObject({
      action: 'Stock adjusted',
      entityId: TEE,
      reason: 'Damaged or lost: Torn',
    });
  });

  it('loses nothing when many people count at once', async () => {
    const { shop } = bench;
    await setStock(shop, TEE, 0);
    const add = () => adjustStock(shop, SYSTEM, TEE, { change: 1, reason: 'Stock count', note: '' });
    await Promise.all(Array.from({ length: 12 }, add));
    expect((await stockOf(shop, TEE)).stock).toBe(12);
  });
});

describe('orders', () => {
  it('move one step at a time, only once paid, and keep their totals', async () => {
    const { shop, payments } = bench;
    await setStock(shop, TEE, 5);
    const shopper = guest('fulfil');
    await put(shop, shopper, TEE);
    const { order: token, quote } = await order(shop, shopper);
    const read = async () => (await readOrder(shop, { token }, true))!;
    const move = async (status: 'processing' | 'dispatched' | 'delivered' | 'cancelled', reason = '') => {
      const { id, version } = await read();
      return moveOrder(shop, SYSTEM, id, { status, reason, version });
    };
    await expect(move('processing')).rejects.toMatchObject({ code: 'WRONG_STEP' });
    await settle(shop, payments.succeed());
    await expect(move('delivered')).rejects.toMatchObject({ code: 'WRONG_STEP' });
    await expect(move('cancelled')).rejects.toMatchObject({ code: 'INVALID_REQUEST' });

    const { id, version } = await read();
    await changeEta(shop, SYSTEM, id, { from: '2027-01-11', to: '2027-01-12', reason: 'The courier is late', version });
    await expect(moveOrder(shop, SYSTEM, id, { status: 'processing', reason: '', version })).rejects.toMatchObject({
      code: 'CHANGED_MEANWHILE',
    });
    await move('processing');
    await move('dispatched');
    await move('delivered');
    const done = await read();
    expect(done).toMatchObject({ status: 'delivered', etaTo: '2027-01-12', totalKobo: quote.totals.totalKobo });
    expect(done.events.some((e) => e.message.includes('The courier is late'))).toBe(true);
    await expect(move('cancelled', 'Too late')).rejects.toMatchObject({ code: 'WRONG_STEP' });
  });

  it('put their pieces back when they are cancelled', async () => {
    const { shop, payments } = bench;
    await setStock(shop, TEE, 5);
    const shopper = guest('cancel');
    await put(shop, shopper, TEE, 2);
    const { order: token } = await order(shop, shopper);
    await settle(shop, payments.succeed());
    expect((await stockOf(shop, TEE)).stock).toBe(3);
    const { id, version } = (await readOrder(shop, { token }, true))!;
    await moveOrder(shop, SYSTEM, id, { status: 'cancelled', reason: 'Changed their mind', version });
    expect(await stockOf(shop, TEE)).toEqual({ stock: 5, reserved: 0 });
  });

  it('are counted apart when no money moved', async () => {
    const { shop } = bench;
    const real = await readOverview(shop, { orders: true });
    expect(real).toMatchObject({ practice: false, paidOrders: 1 });
    expect(real.days).toHaveLength(14);
    expect(real.days.reduce((sum, d) => sum + d.kobo, 0)).toBe(real.salesKobo);
    const practice = await readOverview(
      { ...shop, payments: { ...shop.payments!, mode: 'practice' } as never },
      { orders: true },
    );
    expect(practice).toMatchObject({ practice: true, paidOrders: 0, salesKobo: 0 });
  });
});
