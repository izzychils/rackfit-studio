import { describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { toDraft } from '@/features/admin/service/products/import-pieces';
import { BLANK, changesIn, readFields, toFields, toSlug } from '@/features/admin/service/products/product-draft';
import { toProduct } from '../stand-in/state';

const typed = { ...BLANK, id: 'silk-scarf', name: 'Silk Scarf' };

describe('the product form', () => {
  it('makes an address out of a name', () => {
    expect(toSlug('  Halo Bomber! ')).toBe('halo-bomber');
    expect(toSlug('Crème brûlée')).toBe('creme-brulee');
    expect(toSlug('a'.repeat(63) + ' b')).toBe('a'.repeat(63));
  });

  it('reads a price the way people type it', () => {
    const price = (text: string) => readFields({ ...typed, price: text });
    expect(price('48,500')).toMatchObject({ draft: { price: 48500 } });
    expect(price('48500.50')).toMatchObject({ draft: { price: 48500.5 } });
    // Empty means "not set yet", which is not the same as free.
    expect(price(' ')).toMatchObject({ draft: { price: null } });
    for (const wrong of ['-5', '12.345', 'free', '1e5']) expect(price(wrong)).toHaveProperty('errors.price');
  });

  it('names every box that is wrong at once', () => {
    const { errors } = readFields({ ...typed, id: 'Silk Scarf', name: ' ', currency: '₦' }) as { errors: object };
    expect(Object.keys(errors).sort()).toEqual(['currency', 'id', 'name']);
  });

  it('sends only what changed', () => {
    const before = toProduct({ id: 'silk-scarf', name: 'Silk Scarf', price: 100, sizes: ['One size'] });
    const read = readFields({ ...toFields(before), price: '120', sizes: 'One size, One size' });
    expect('draft' in read && changesIn(read.draft, before)).toEqual({ price: 120 });
  });
});

describe('adding the studio pieces', () => {
  it('describes every piece in a way the form would accept, without a price', () => {
    for (const [i, piece] of wardrobe.products.entries()) {
      const draft = toDraft(piece, i);
      expect(draft.price).toBeNull();
      expect(readFields(toFields(toProduct(draft)))).toHaveProperty('draft');
      expect(draft.colourways.every((c) => /^#[0-9A-F]{6}$/.test(c.hex_code!))).toBe(true);
    }
  });
});
