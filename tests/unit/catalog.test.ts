import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalog } from '@/content';
import manifestJson from '@/content/asset-manifest.json';
import { defaultProfile, PRESET_IDS, setDimension } from '@/domain/avatar/profile';
import { previewAvailability, type AssetManifest } from '@/domain/catalog/assets';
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
    expect(() => new Catalog([{ ...tee, ...change } as ProductInput])).toThrow(message);
  });

  it('rejects duplicate ids', () => {
    expect(() => new Catalog([tee, tee])).toThrow(/duplicate/);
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

  it('can show both hero garments in M and XXL on both presets', () => {
    for (const p of catalog.products.filter((x) => x.hero && x.asset.kind === 'top'))
      for (const preset of PRESET_IDS)
        for (const size of ['m', 'xxl'])
          expect(previewAvailability(manifest, p, size, defaultProfile(preset)).available, `${p.id} ${size} ${preset}`).toBe(
            true,
          );
  });
});

describe('previewAvailability', () => {
  const bomber = catalog.find('halo-bomber')!;

  it('refuses the size that cannot go around a 98 cm chest', () => {
    expect(previewAvailability(manifest, bomber, 's', defaultProfile('man'))).toMatchObject({
      available: false,
      reason: 'too-small',
    });
  });

  it('refuses a body larger than the size was draped over', () => {
    const profile = setDimension(defaultProfile('man'), 'chest', 116, 'slider');
    expect(previewAvailability(manifest, bomber, 'm', profile)).toEqual({
      available: false,
      reason: 'too-small',
      exceeded: ['chest'],
    });
    expect(previewAvailability(manifest, bomber, 'xxl', profile).available).toBe(true);
  });

  it('refuses a measurement the avatar cannot show', () => {
    const profile = setDimension(defaultProfile('man'), 'waist', 140, 'measured');
    expect(previewAvailability(manifest, bomber, 'xxl', profile)).toMatchObject({ available: false, reason: 'outside-range' });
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
