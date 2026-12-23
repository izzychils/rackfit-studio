import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalog } from '@/content';
import manifestJson from '@/content/asset-manifest.json';
import { defaultProfile, PRESET_IDS, setDimension } from '@/domain/avatar/profile';
import { garmentShapes, goesAround, previewOf, strainShape, type AssetManifest } from '@/domain/catalog/assets';
import { Catalog } from '@/domain/catalog/catalog';
import type { ProductInput } from '@/domain/catalog/schema';
import { footwearGuidance } from '@/domain/fit/footwear';

const manifest = manifestJson as unknown as AssetManifest;

const tee: ProductInput = {
  id: 'plain-tee',
  name: 'Plain Tee',
  category: 'tops',
  summary: 'A tee.',
  material: 'Cotton',
  stretch: null,
  price: { amount: 20, currency: 'USD', placeholder: true },
  modes: ['photo'],
  colorways: [{ id: 'white', label: 'White', hex: '#ffffff', trimHex: '#eeeeee' }],
  sizes: [{ id: 'm', label: 'M', system: 'alpha', garment: {}, provenance: 'estimated' }],
  defaultSizeId: 'm',
  asset: { kind: 'top', finish: 'jersey', version: 1 },
  rights: { owner: 'Test', license: 'Test' },
};

describe('Catalog', () => {
  it('falls back to valid choices for an edited link', () => {
    const { colorway, size } = catalog.resolve({ productId: 'halo-bomber', colorId: 'nope', sizeId: '<script>' })!;
    expect([colorway.id, size.id]).toEqual(['lilac', 'm']);
  });

  it('does not invent a product', () => {
    expect(catalog.resolve({ productId: 'missing' })).toBeUndefined();
    expect(catalog.findVariant('halo-bomber.nope')).toBeUndefined();
    expect(catalog.findVariant('halo-bomber.lilac.extra')).toBeUndefined();
  });

  it.each([
    ['fit guidance without a critical point', { modes: ['fit'] }, /critical ease band/],
    ['a default size that does not exist', { defaultSizeId: 'xl' }, /defaultSizeId/],
    ['photo try-on for shoes', { category: 'shoes' }, /garments only/],
  ])('rejects %s', (_name, change, message) => {
    expect(() => Catalog.parse([{ ...tee, ...change } as ProductInput])).toThrow(message);
  });

  it('rejects duplicate ids', () => {
    expect(() => Catalog.parse([tee, tee])).toThrow(/duplicate/);
  });
});

describe('baked assets', () => {
  const files = JSON.stringify(manifest).match(/\/assets\/3d\/[\w.-]+\.glb/g) ?? [];

  it('exist on disk for every entry in the manifest', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !existsSync(`public${f}`))).toEqual([]);
  });

  it('cover every product and avatar', () => {
    for (const id of PRESET_IDS) expect(manifest.avatars[id], id).toBeDefined();
    for (const p of catalog.products) expect(manifest.products[p.id]?.display, p.id).toBeDefined();
  });

  it('have a still for every colour, which the photo provider needs', () => {
    const missing = catalog.products
      .flatMap((p) => p.colorways.map((c) => `public/assets/garments/${p.id}.${c.id}.png`))
      .filter((f) => !existsSync(f));
    expect(missing).toEqual([]);
  });

  it('keep the first 3D view within the 4 MB budget', () => {
    const rack = catalog.inCategory('tops').reduce((sum, p) => sum + manifest.products[p.id]!.display!.bytes, 0);
    expect(rack).toBeLessThan(4 * 1024 * 1024);
  });

  it('can show every size of every garment, on every body it is made for', () => {
    const garments = catalog.products.filter((p) => p.modes.includes('avatar') && p.modes.includes('fit'));
    expect(garments).toHaveLength(24);
    const missing = garments.flatMap((p) =>
      PRESET_IDS.flatMap((preset) =>
        p.sizes
          .filter(({ id }) => !previewOf(manifest, p, id, defaultProfile(preset)).available)
          .map(({ id }) => `${p.id} ${id} ${preset}`),
      ),
    );
    expect(missing).toEqual([]);
  });
});

describe('previewOf', () => {
  const bomber = catalog.find('halo-bomber')!;
  const man = defaultProfile('man');

  it('shows a size that is too small, and names where it is stretched', () => {
    expect(previewOf(manifest, bomber, 's', man)).toMatchObject({ available: true, stretched: ['chest'], outside: [] });
    expect(previewOf(manifest, bomber, 'm', man)).toMatchObject({ available: true, stretched: [], outside: [] });
  });

  it('knows a body that is larger than the cloth', () => {
    const broad = setDimension(man, 'chest', 116, 'slider');
    expect(previewOf(manifest, bomber, 'm', broad)).toMatchObject({ available: true, stretched: ['chest'] });
    expect(goesAround(manifest, bomber, 'm', broad)).toBe(false);
    expect(goesAround(manifest, bomber, 'xxl', broad)).toBe(true);
  });

  it('says when the mannequin itself cannot take a number', () => {
    const profile = setDimension(man, 'waist', 140, 'measured');
    expect(previewOf(manifest, bomber, 'xxl', profile)).toMatchObject({ available: true, outside: ['waist'] });
  });
});

describe('garmentShapes', () => {
  const limits = { chest: 106, waist: 120, hip: 80, shoulder: 51 };

  it('follows the body in real cloth up to the limit, then stretches', () => {
    // 106 is halfway from 88 to 124.
    expect(garmentShapes('man', limits, { chest: 0.25, waist: 0.5, hip: 0, shoulder: 1 })).toMatchObject({
      chest: 0.25,
      [strainShape('chest')]: 0,
      waist: 0.5,
      shoulder: 1,
    });
    const past = garmentShapes('man', limits, { chest: 0.75, waist: 0, hip: 0.4, shoulder: 0 });
    expect(past['chest']).toBe(0.5);
    expect(past[strainShape('chest')]).toBeCloseTo(0.5);
    // Too small even for the slimmest body, so all of it is stretch.
    expect(past['hip']).toBe(0);
    expect(past[strainShape('hip')]).toBeCloseTo(0.4);
  });

  it('leaves out a stretched shape the file does not have', () => {
    expect(garmentShapes('man', limits, { chest: 0, waist: 1, hip: 0, shoulder: 1 })).not.toHaveProperty(strainShape('waist'));
  });
});

describe('footwearGuidance', () => {
  const shoe = catalog.find('orbit-low')!;

  it('picks the smallest size cut for a foot at least that long', () => {
    expect(footwearGuidance(shoe, 268)).toMatchObject({ kind: 'match', size: { label: '42' }, spareMm: 0 });
    expect(footwearGuidance(shoe, 270)).toMatchObject({ kind: 'match', size: { label: '43' }, spareMm: 5 });
  });

  it('does not stretch the chart to reach a foot', () => {
    expect(footwearGuidance(shoe, 205)).toMatchObject({ kind: 'outside-range', nearest: { label: '36' } });
    expect(footwearGuidance(shoe, 310)).toMatchObject({ kind: 'outside-range', nearest: { label: '45' } });
  });

  it('has nothing to say without a chart', () => {
    expect(footwearGuidance(catalog.find('halo-bomber')!, 268)).toEqual({ kind: 'no-chart' });
  });
});
