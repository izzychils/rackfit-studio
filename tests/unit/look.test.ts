import { beforeEach, describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { LOOKS } from '@/content/outfits';
import { placeOf, PLACES } from '@/domain/catalog/kinds';
import { lookOutfit } from '@/features/looks/wear';
import { findLook, isLook, lookPath, staysWith } from '@/features/studio/look';
import { lookOn, resetStudio, useStudio, wornNow } from '@/features/studio/store';
import { arrive, toSearch } from '@/features/studio/url';

const state = () => useStudio.getState();
const search = (path: string) => path.slice(path.indexOf('?'));
const wornIds = () => PLACES.flatMap((p) => wornNow(state())[p]?.productId ?? []).sort();
/** Somebody who has been trying things on: every place is taken. */
const browse = () => {
  for (const id of [
    'ridge-cargo',
    'court-high',
    'quill-oxford',
    'field-overshirt',
    'signal-cap',
    'prism-sunglasses',
    'market-tote',
  ])
    state()[state().stage === 'fitting' ? 'swap' : 'tryOn']({ productId: id });
};

describe('a look from the lookbook', () => {
  beforeEach(resetStudio);

  it.each(LOOKS)('$title is worn exactly as it is, whatever was on before', (look) => {
    browse();
    expect(wornIds()).toHaveLength(7);
    arrive(search(lookPath(look)));
    expect(wornIds()).toEqual(look.pieces.map((p) => p.productId).sort());
    expect(isLook(wornNow(state()), look)).toBe(true);
    expect(state().profile.presetId).toBe(look.preset);
    // The same pieces, colours and prices as on its own page.
    const page = lookOutfit(look).reduce((sum, s) => sum + s.product.price.amount, 0);
    const studio = Object.values(wornNow(state())).reduce(
      (sum, p) => sum + (p ? wardrobe.resolve(p)!.product.price.amount : 0),
      0,
    );
    expect(studio).toBe(page);
  });

  it('keeps its id in the address until something about it changes', () => {
    arrive(search(lookPath(findLook('soft-landing')!)));
    expect(toSearch(state())).toMatch(/^\?look=soft-landing&item=halo-bomber&color=lilac&size=m&room=avatar$/);
    state().selectSize('l');
    expect(toSearch(state())).toContain('look=soft-landing');
    state().selectColor('ink');
    expect(toSearch(state())).not.toContain('look=');
    state().selectColor('lilac');
    expect(lookOn(state())?.id).toBe('soft-landing');
    state().takeOff('feet');
    expect(toSearch(state())).not.toContain('look=');
  });

  it('gives back the outfit it took the place of', () => {
    browse();
    const before = wornNow(state());
    arrive(search(lookPath(findLook('cold-start')!)));
    arrive(search(lookPath(findLook('slow-sunday')!)));
    expect(state().own).toEqual(before);
    state().putOwnBack();
    expect(wornNow(state())).toMatchObject(before);
    expect(state().own).toBeNull();
  });

  it('can be added to an outfit instead, and then only takes the places it needs', () => {
    browse();
    const look = findLook('soft-landing')!;
    expect(staysWith(wornNow(state()), look).map((p) => p.productId)).toEqual(['signal-cap', 'prism-sunglasses', 'market-tote']);
    arrive(search(lookPath(look, 'mine')));
    expect(wornIds()).toEqual([...look.pieces.map((p) => p.productId), 'signal-cap', 'prism-sunglasses', 'market-tote'].sort());
    // It is not the look any more, so nothing says that it is.
    expect(toSearch(state())).not.toContain('look=');
  });

  it('takes a dress off, and is not mixed up by the address', () => {
    state().tryOn({ productId: 'isle-tee-dress' });
    arrive('?look=soft-landing&item=court-high&color=ink&size=44&room=avatar');
    expect(state().selection).toMatchObject({ productId: 'halo-bomber', colorId: 'lilac', sizeId: 'm' });
    expect(lookOn(state())?.id).toBe('soft-landing');
    arrive('?look=no-such-look&item=court-high&room=avatar');
    expect(state().selection).toMatchObject({ productId: 'court-high' });
  });

  it('cannot be changed while the site is running', () => {
    const look = LOOKS[0]!;
    expect(Object.isFrozen(LOOKS) && Object.isFrozen(look) && Object.isFrozen(look.pieces[0])).toBe(true);
    expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length);
    for (const { pieces } of LOOKS)
      expect(new Set(pieces.map((p) => placeOf(wardrobe.find(p.productId)!))).size).toBe(pieces.length);
  });
});
