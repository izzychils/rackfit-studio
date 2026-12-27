import { describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { feedSchema, merge, type FeedProduct } from '@/domain/catalog/feed';

const bomber = (change: Partial<FeedProduct> = {}): FeedProduct => ({
  id: 'halo-bomber',
  name: 'Halo Bomber',
  description: null,
  category: 'tops',
  price: 48500,
  currency: 'NGN',
  sizes: ['S', 'M'],
  modes: ['rack', 'avatar', 'photo'],
  photo_try_on: true,
  colourways: [{ id: 'ink', label: 'Midnight', hex_code: '#000000', available: true, garment_image_url: 'https://x.test/a.png' }],
  ...change,
});

describe('the product list from the API', () => {
  it('changes nothing until there is one', () => {
    expect(merge(wardrobe, null)).toBe(wardrobe);
    expect(merge(wardrobe, []).products).toHaveLength(wardrobe.products.length);
  });

  it('sets the price, name, stock and colours of a piece, and keeps its shape', () => {
    const ours = wardrobe.find('halo-bomber')!;
    const { products } = merge(wardrobe, [bomber()]);
    // Everything the API leaves out is no longer for sale.
    expect(products.map((p) => p.id)).toEqual(['halo-bomber']);
    const [piece] = products;
    expect(piece!.price).toEqual({ amount: 48500, currency: 'NGN', placeholder: false });
    expect(piece!.asset).toBe(ours.asset);
    expect(piece!.sizes.filter((s) => s.available).map((s) => s.label)).toEqual(['S', 'M']);
    // The cloth keeps the hex its picture was taken in.
    expect(piece!.colorways).toMatchObject([
      { id: 'ink', label: 'Midnight', hex: ours.colorways.find((c) => c.id === 'ink')!.hex },
    ]);
    expect(piece!.modes).toContain('photo');
  });

  it('keeps calling a price a sample until a real one is set', () => {
    expect(merge(wardrobe, [bomber({ price: null })]).find('halo-bomber')!.price.placeholder).toBe(true);
  });

  it('offers photo try-on only when the API does', () => {
    expect(merge(wardrobe, [bomber({ photo_try_on: false })]).find('halo-bomber')!.modes).not.toContain('photo');
  });

  it('moves the usual size when it is sold out', () => {
    expect(merge(wardrobe, [bomber({ sizes: ['XL'] })]).find('halo-bomber')!.defaultSizeId).toBe('xl');
  });

  it('sells a product it has no shape for with pictures only', () => {
    const shop = merge(wardrobe, [bomber(), bomber({ id: 'silk-scarf', name: 'Silk Scarf', category: 'Jackets' })]);
    expect(shop.find('silk-scarf')).toBeUndefined();
    expect(shop.extras).toMatchObject([{ id: 'silk-scarf', category: 'outerwear', kind: 'Jackets', price: { amount: 48500 } }]);
  });

  it('leaves out one product that is written wrongly, not the whole shop', () => {
    const list = feedSchema.parse({ products: [bomber(), { id: 'broken' }, bomber({ id: 'fine' })] });
    expect(list.map((p) => p.id)).toEqual(['halo-bomber', 'fine']);
  });
});
