import { describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { toApi } from '@/domain/catalog/feed';
import { adminProductSchema } from '@/features/admin/api/products';
import { readAmount } from '@/features/admin/parts/money';
import { blank, toFields, type Fields } from '@/features/admin/products/product-fields';
import { changesIn, readFields } from '@/features/admin/products/read-fields';
import { toSlug, trimOf } from '@/features/admin/products/slug';

const good = (change: Partial<Fields> = {}): Fields => {
  const start = blank();
  return {
    ...start,
    id: 'dune-shirt',
    name: 'Dune Shirt',
    summary: 'A light shirt.',
    material: 'Linen',
    price: '₦12,500',
    colors: [{ ...start.colors[0]!, label: 'Ocean Blue', hex: '#2255AA' }],
    ...change,
  };
};
/** One of ours, as the API gives it back to an admin. */
const listed = (id: string) => {
  const { colorways, ...rest } = toApi(wardrobe.find(id)!);
  return adminProductSchema.parse({
    ...rest,
    isActive: true,
    sortOrder: 3,
    colorways: colorways.map((c) => ({ ...c, variantId: `${id}.${c.id}`, garmentImageUrl: null })),
  });
};

describe('the product form', () => {
  it('reads money and names the way people write them', () => {
    expect(['12,500.50', '₦ 900', '-1', 'cheap', ''].map(readAmount)).toEqual([12_500.5, 900, null, null, null]);
    expect(toSlug('Crème Brûlée 2!')).toBe('creme-brulee-2');
    expect(toSlug('a'.repeat(63) + ' b')).toBe('a'.repeat(63));
    expect(trimOf('#ffffff')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('makes a product the catalogue takes', () => {
    const fields = good();
    fields.sizes[0]!.garment.chest = '98,5';
    expect(readFields(fields, null)).toMatchObject({
      ok: true,
      value: {
        id: 'dune-shirt',
        price: { amount: 12_500, currency: 'NGN', placeholder: false },
        colorways: [{ id: 'ocean-blue', hex: '#2255aa' }],
        sizes: [{ id: 's', garment: { chest: 98.5 } }, { id: 'm' }, { id: 'l' }],
        defaultSizeId: 'm',
      },
    });
  });

  it('names every mistake at once, where it is', () => {
    const fields = good({ price: '', summary: ' ', modes: ['photo', 'fit'] });
    fields.sizes[1]!.label = 'S';
    fields.sizes[2]!.garment.chest = 'wide';
    const read = readFields(fields, null);
    const wrong = read.ok ? [] : read.errors.map((e) => e.field);
    for (const field of ['price', 'summary', 'sizes.2.garment.chest']) expect(wrong).toContain(field);
  });

  it('never offers a photo try-on of shoes', () => {
    const read = readFields(good({ category: 'shoes', modes: ['photo', 'rack'] }), null);
    expect(read.ok && read.value.modes).toEqual(['rack']);
  });

  it('sends only what changed, and can leave a sample price alone', () => {
    const before = listed('halo-bomber');
    const read = (change: Partial<Fields>) => {
      const result = readFields({ ...toFields(before), ...change }, before);
      return result.ok ? changesIn(result.value, before) : result.errors;
    };
    expect(read({})).toEqual({});
    expect(read({ name: 'Halo Jacket', price: '48500' })).toEqual({
      name: 'Halo Jacket',
      price: { amount: 48_500, currency: 'NGN', placeholder: false },
    });
  });

  it('opens every piece of ours without finding fault with it', () => {
    for (const { id } of wardrobe.products) {
      const before = listed(id);
      const read = readFields(toFields(before), before);
      expect(read.ok ? changesIn(read.value, before) : read.errors, id).toEqual({});
    }
  });
});
