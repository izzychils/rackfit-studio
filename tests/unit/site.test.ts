import { describe, expect, it } from 'vitest';
import { wardrobe as catalog } from '@/content';
import { assets } from '@/content/manifest';
import { COMPANIONS, LOOKS } from '@/content/outfits';
import { applyVolume, defaultProfile, PRESET_IDS } from '@/domain/avatar/profile';
import { placeOf } from '@/domain/catalog/kinds';
import { CATEGORIES } from '@/domain/catalog/schema';
import { searchProducts } from '@/domain/catalog/search';
import { dress, wearing, type PieceRef } from '@/domain/styling/outfit';
import { createDemoAuth } from '@/features/auth/demo-client';
import type { Account } from '@/features/auth/types';

const all = { text: '', category: 'all', sort: 'featured' } as const;

describe('searchProducts', () => {
  it('matches every word, in any order, anywhere in a product', () => {
    const names = (text: string) => searchProducts(catalog.products, { ...all, text }).map((p) => p.id);
    expect(names('LINEN coral')).toEqual(['cove-camp-shirt']);
    expect(names('bomber lilac')).toEqual(names('lilac bomber'));
    expect(names('submarine')).toEqual([]);
  });

  it('sorts without changing the catalogue', () => {
    const before = catalog.products.map((p) => p.id);
    const prices = searchProducts(catalog.products, { ...all, sort: 'price-up' }).map((p) => p.price.amount);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(catalog.products.map((p) => p.id)).toEqual(before);
  });
});

describe('outfits', () => {
  const place = (id: string) => placeOf(catalog.find(id)!.asset.kind);

  it("puts the shopper's own pieces first and fills only what they left open", () => {
    const house = [{ productId: 'drift-jean' }, { productId: 'orbit-low' }];
    expect(wearing({}, house, place)).toEqual(house);
    expect(wearing({ lower: { productId: 'ridge-cargo' }, feet: null }, house, place)).toEqual([{ productId: 'ridge-cargo' }]);
  });

  it('keeps a size the shopper picked, and otherwise finds one that goes around', () => {
    const large = applyVolume(defaultProfile('man'), 1);
    const size = (pieces: PieceRef[]) => dress(catalog, assets, large, pieces).map((s) => s.size.id);
    expect(size([{ productId: 'halo-bomber', sizeId: 's' }])).toEqual(['s']);
    expect(size([{ productId: 'halo-bomber' }])).toEqual(['xxl']);
    // Nobody is left without trousers because the largest pair is too small.
    expect(size([{ productId: 'drift-jean' }])).toEqual(['xxl']);
  });

  it.each(LOOKS)('$title can be worn whole on its mannequin', (look) => {
    const worn = dress(catalog, assets, defaultProfile(look.preset), look.pieces);
    expect(worn.map((s) => s.product.id)).toEqual(look.pieces.map((p) => p.productId));
    expect(worn.map((s) => s.colorway.id)).toEqual(look.pieces.map((p) => p.colorId));
  });

  it('never puts two pieces in one place, or one where something is already worn', () => {
    const profile = defaultProfile('man');
    const twice = [{ productId: 'drift-jean' }, { productId: 'ridge-cargo' }, { productId: 'orbit-low' }];
    expect(dress(catalog, assets, profile, twice).map((s) => s.product.id)).toEqual(['drift-jean', 'orbit-low']);
    expect(dress(catalog, assets, profile, twice, ['lower']).map((s) => s.product.id)).toEqual(['orbit-low']);
  });

  it('dresses both mannequins around every category', () => {
    for (const preset of PRESET_IDS)
      for (const category of CATEGORIES) {
        const places = dress(catalog, assets, defaultProfile(preset), COMPANIONS[category]).map((s) =>
          placeOf(s.product.asset.kind),
        );
        expect(places, `${preset} ${category}`).toHaveLength(COMPANIONS[category].length);
      }
  });
});

describe('demo sign-in', () => {
  const make = () => {
    let kept: Account | null = null;
    const store = { read: () => kept, write: (v: Account | null) => void (kept = v), clear: () => void (kept = null) };
    return { auth: createDemoAuth(store, () => 'id'), kept: () => kept };
  };

  it('accepts anyone, and keeps no password', async () => {
    const { auth, kept } = make();
    expect(await auth.signIn({ email: ' ada.l@example.com ', password: 'long enough' })).toMatchObject({ ok: true });
    expect(kept()).toEqual({ id: 'id', name: 'Ada', email: 'ada.l@example.com', guest: false });
  });

  it.each([
    [{ email: 'ada', password: 'long enough' }, 'invalid-email'],
    [{ email: 'ada@example.com', password: 'short' }, 'password-too-short'],
  ])('explains what is wrong with %o', async (credentials, reason) => {
    const { auth, kept } = make();
    expect(await auth.signIn(credentials)).toEqual({ ok: false, reason });
    expect(kept()).toBeNull();
  });

  it('lets a guest in and forgets them on the way out', async () => {
    const { auth } = make();
    await auth.continueAsGuest();
    expect(await auth.current()).toMatchObject({ guest: true });
    await auth.signOut();
    expect(await auth.current()).toBeNull();
  });
});
