import { describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { assortment, feedSchema, pack, toApi, unpack } from '@/domain/catalog/feed';
import type { Product } from '@/domain/catalog/schema';
import { availabilityOf, canBuy, leftOf } from '@/domain/catalog/stock';

const ours = wardrobe.find('halo-bomber')!;
/** The bomber as the API would list it. */
const live = (change: Partial<Product> = {}): Product => ({
  ...(toApi(ours) as Product),
  price: { amount: 48_500, currency: 'NGN', placeholder: false },
  stock: {},
  ...change,
});

describe('the product list from the API', () => {
  it('changes nothing until there is one', () => {
    expect(assortment(wardrobe, null)).toBe(wardrobe);
    expect(assortment(wardrobe, [])).toBe(wardrobe);
  });

  it('decides what is for sale, and for how much', () => {
    const shop = assortment(wardrobe, [live({ name: 'Halo Jacket', summary: 'New words.' })]);
    // Everything the API leaves out is no longer for sale.
    expect(shop.products.map((p) => p.id)).toEqual(['halo-bomber']);
    expect(shop.find('halo-bomber')).toMatchObject({
      name: 'Halo Jacket',
      summary: 'New words.',
      price: { amount: 48_500, currency: 'NGN', placeholder: false },
      // It says "tops", and our rail knows better. The 3D files are ours as well.
      category: 'outerwear',
      asset: ours.asset,
    });
  });

  it('keeps the colour a picture was taken in, and leaves out one without a picture', () => {
    const [first] = ours.colorways;
    const sand = { id: 'sand', label: 'Sand', hex: '#c9a77a', trimHex: '#8a6d45', available: true, photo: true };
    const read = (colorways: Product['colorways']) => assortment(wardrobe, [live({ colorways })]).find('halo-bomber')!.colorways;
    expect(read([{ ...first!, label: 'Violet', hex: '#000000' }, sand])).toMatchObject([
      { id: first!.id, label: 'Violet', hex: first!.hex },
    ]);
    expect(read([first!, { ...sand, picture: 'https://res.cloudinary.com/x/sand.png' }]).map((c) => c.id)).toEqual([
      first!.id,
      'sand',
    ]);
  });

  it('moves the usual size when it is not sold any more', () => {
    const sizes = ours.sizes.map((s) => ({ ...s, available: s.id === 'xl' }));
    expect(assortment(wardrobe, [live({ sizes })]).find('halo-bomber')!.defaultSizeId).toBe('xl');
  });

  it('sells a product it has no shape for with pictures only', () => {
    const shop = assortment(wardrobe, [live(), live({ id: 'silk-scarf', name: 'Silk Scarf' })]);
    expect(shop.find('silk-scarf')).toBeUndefined();
    expect(shop.extras.map((p) => p.id)).toEqual(['silk-scarf']);
    expect(shop.listed('silk-scarf')?.name).toBe('Silk Scarf');
    // With nothing we can draw, the studio keeps its own rail.
    expect(assortment(wardrobe, [live({ id: 'silk-scarf' })]).products).toHaveLength(wardrobe.products.length);
  });

  it('leaves out one product that is written wrongly, not the whole shop', () => {
    const list = feedSchema.parse({ products: [live(), { id: 'broken' }, { ...live(), id: 'fine', uuid: 'extra' }] });
    expect(list.map((p) => p.id)).toEqual(['halo-bomber', 'fine']);
  });

  it('travels to the browser as what is different, and arrives whole', () => {
    const feed = [live({ stock: { lilac: { m: 2 } } }), live({ id: 'silk-scarf' })];
    const packed = pack(wardrobe, feed);
    expect(Object.keys(packed[0]!)).not.toContain('sizes');
    expect(unpack(wardrobe, packed)).toEqual(feed);
  });

  it('is sent every piece of ours in a shape it takes', () => {
    for (const piece of wardrobe.products) {
      const sent = toApi(piece);
      expect(['tops', 'bottoms', 'shoes', 'accessories']).toContain(sent.category);
      expect(sent).not.toHaveProperty('stock');
    }
  });
});

describe('stock', () => {
  const counted = live({ stock: { lilac: { m: 2, l: 0 } } });

  it('is unknown until somebody has counted, and nothing after that', () => {
    expect(leftOf(live(), 'lilac', 'm')).toBeUndefined();
    expect(canBuy(live(), 'lilac', 'm')).toBe(true);
    expect([leftOf(counted, 'lilac', 'm'), leftOf(counted, 'lilac', 'xl'), leftOf(counted, 'ink', 'm')]).toEqual([2, 0, 0]);
  });

  it('closes a size that is sold out, a colour that is hidden, and nothing else', () => {
    expect([canBuy(counted, 'lilac', 'm'), canBuy(counted, 'lilac', 'l')]).toEqual([true, false]);
    const hidden = { ...counted, colorways: counted.colorways.map((c) => ({ ...c, available: false })) };
    expect(canBuy(hidden, 'lilac', 'm')).toBe(false);
    expect([undefined, 0, 5, 6].map(availabilityOf)).toEqual(['unknown', 'sold-out', 'low', 'in-stock']);
  });
});
