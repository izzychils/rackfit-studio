import { beforeEach, describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { defaultProfile } from '@/domain/avatar/profile';
import { placeOf } from '@/domain/catalog/kinds';
import { boxFor, guessView, inOrder, pictureBox, stanceFor } from '@/features/photo/overlay/place';
import { savedSchema, toBody, toSaved, toWorn } from '@/features/studio/saved';
import { resetStudio, useStudio, wornNow } from '@/features/studio/store';
import { fromSearch } from '@/features/studio/url';

const pick = (productId: string) => wardrobe.resolve({ productId })!;

describe('an outfit that comes back', () => {
  it('drops what the shop no longer sells, and what sits in the wrong place', () => {
    const worn = toWorn({
      upper: { productId: 'anchor-tee', colorId: 'iris', sizeId: 'l' },
      lower: { productId: 'gone-for-good' },
      feet: { productId: 'signal-cap' },
      head: null,
    });
    expect(worn).toEqual({ upper: { productId: 'anchor-tee', colorId: 'iris', sizeId: 'l' }, head: null });
  });

  it('never trusts a body that was edited by hand', () => {
    const body = defaultProfile('woman');
    expect(toBody(JSON.parse(JSON.stringify(body)))).toMatchObject({ presetId: 'woman', dimensions: body.dimensions });
    for (const bad of [null, {}, { ...body, heightCm: 9000 }, { ...body, presetId: 'giant' }]) expect(toBody(bad)).toBeNull();
  });

  it('survives being written down and read again', () => {
    const state = {
      profile: defaultProfile('man'),
      bodyChosen: true,
      styled: false,
      follow: true,
      unit: 'in' as const,
      own: null,
    };
    const worn = toWorn({ upper: { productId: 'anchor-tee' } });
    const saved = {
      ...toSaved(state, worn, { productId: 'anchor-tee', colorId: 'ink', sizeId: 'm' }),
      bodyFrom: 'visit-1',
    };
    expect(savedSchema.parse(JSON.parse(JSON.stringify(saved)))).toMatchObject({
      slots: worn,
      unit: 'in',
      follow: true,
      bodyFrom: 'visit-1',
    });
  });
});

describe('coming back to the studio', () => {
  beforeEach(resetStudio);

  it('puts the saved outfit back on, and tries a linked piece over it', () => {
    const { hydrate } = useStudio.getState();
    hydrate({ worn: toWorn({ upper: { productId: 'anchor-tee' }, lower: { productId: 'ridge-cargo' } }) });
    hydrate(fromSearch('?item=signal-cap&room=avatar'));
    expect(Object.keys(wornNow(useStudio.getState())).toSorted()).toEqual(['head', 'lower', 'upper']);
  });
});

describe('choosing one piece after another', () => {
  beforeEach(resetStudio);
  const names = () =>
    Object.fromEntries(Object.entries(wornNow(useStudio.getState())).map(([place, p]) => [place, p?.productId]));

  it('changes only the place the new piece goes', () => {
    for (const productId of ['anchor-tee', 'drift-jean', 'orbit-low', 'signal-cap']) useStudio.getState().tryOn({ productId });
    expect(names()).toEqual({ upper: 'anchor-tee', lower: 'drift-jean', feet: 'orbit-low', head: 'signal-cap' });
    useStudio.getState().swap({ productId: 'ridge-cargo' });
    expect(names()).toEqual({ upper: 'anchor-tee', lower: 'ridge-cargo', feet: 'orbit-low', head: 'signal-cap' });
  });

  it('wears a jacket over the top', () => {
    for (const productId of ['anchor-tee', 'halo-bomber']) useStudio.getState().tryOn({ productId });
    expect(names()).toEqual({ upper: 'anchor-tee', outer: 'halo-bomber' });
  });

  it('asks before a dress takes the place of a top and trousers', () => {
    const { tryOn, answer } = useStudio.getState();
    const dress = wardrobe.products.find((p) => placeOf(p) === 'whole')!.id;
    for (const productId of ['anchor-tee', 'drift-jean', 'orbit-low']) tryOn({ productId });
    useStudio.getState().swap({ productId: dress });
    expect(useStudio.getState().asking?.places.toSorted()).toEqual(['lower', 'upper']);
    answer(false);
    expect(names()).toEqual({ upper: 'anchor-tee', lower: 'drift-jean', feet: 'orbit-low' });
    useStudio.getState().swap({ productId: dress });
    answer(true);
    expect(names()).toEqual({ whole: dress, feet: 'orbit-low' });
  });
});

describe('clothes on a photo', () => {
  const ink = { x: 0.1, y: 0.05, width: 0.8, height: 0.9, aspect: 1 };
  // A pair of shoes from the side is a low, wide picture.
  const inkOf = (id: string) => (id === 'orbit-low' ? { ...ink, aspect: 3 } : ink);

  it('puts a hat over trousers over shoes, and a jacket over a top', () => {
    const order = inOrder(['signal-cap', 'halo-bomber', 'anchor-tee', 'orbit-low', 'drift-jean'].map(pick));
    expect(order.map((s) => s.product.id)).toEqual(['orbit-low', 'drift-jean', 'anchor-tee', 'halo-bomber', 'signal-cap']);
  });

  it('places head, body, legs and feet from top to bottom', () => {
    const aspect = 2;
    expect(guessView(aspect)).toBe('full');
    const stance = stanceFor('full', aspect, 180);
    const boxes = ['signal-cap', 'anchor-tee', 'drift-jean', 'orbit-low'].map((id) => boxFor(pick(id), inkOf(id), stance, 180));
    const tops = boxes.map((b) => b.y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    for (const box of boxes) {
      expect(box.x + box.width / 2).toBeCloseTo(0.5);
      expect(box.y + box.height).toBeLessThan(aspect);
    }
  });

  it('makes a larger size larger', () => {
    const stance = stanceFor('half', 4 / 3, 178);
    const size = (sizeId: string) => boxFor(wardrobe.resolve({ productId: 'anchor-tee', sizeId })!, ink, stance, 178).height;
    expect(size('xl')).toBeGreaterThan(size('s'));
  });

  it('lands the visible part of a picture in its box, whatever empty edge it has', () => {
    const box = { x: 0.2, y: 0.3, width: 0.4, height: 0.5 };
    const whole = pictureBox(box, ink);
    expect(whole.x + ink.x * whole.width).toBeCloseTo(box.x);
    expect(whole.y + (ink.y + ink.height) * whole.height).toBeCloseTo(box.y + box.height);
  });
});
