import { describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { adviceChecks } from '@/features/admin/products/advice';
import { blank, toFields, type Fields } from '@/features/admin/products/product-fields';

const fieldsOf = (id: string): Fields =>
  toFields({ ...wardrobe.find(id)!, isActive: true, sortOrder: 0 } as unknown as Parameters<typeof toFields>[0]);
const open = (fields: Fields) =>
  adviceChecks(fields)
    .filter((c) => !c.done)
    .map((c) => c.text);

describe('what fit advice still needs', () => {
  it('asks for a tape measure on every sample piece, and for nothing once it has been there', () => {
    for (const { id, modes } of wardrobe.products.filter((p) => p.modes.includes('fit') || p.category === 'shoes')) {
      expect(modes.length).toBeGreaterThan(0);
      const fields = fieldsOf(id);
      expect(open(fields), id).toEqual([expect.stringMatching(/^Measure a finished piece/)]);
      expect(open({ ...fields, provenance: 'measured' }), id).toEqual([]);
    }
  });

  it('names the size and the point where a number is missing', () => {
    const fields = fieldsOf('halo-bomber');
    const [first, ...rest] = fields.sizes;
    const holed = { ...fields, sizes: [{ ...first!, garment: { ...first!.garment, chest: ' ' } }, ...rest] };
    expect(open(holed)).toContain('S has no chest. Those sizes get no advice.');
  });

  it('starts a new piece with everything still to do', () => {
    expect(open(blank())).toHaveLength(2);
    expect(open({ ...blank(), category: 'shoes', stretch: 'none' })[0]).toMatch(/^Add the foot length for S, M and L/);
  });
});
