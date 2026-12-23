import { beforeEach, describe, expect, it } from 'vitest';
import { catalog } from '@/content';
import { piecesIn } from '@/features/studio/pieces';
import { resetStudio, useStudio, volumeOf } from '@/features/studio/store';
import { fromSearch, toSearch } from '@/features/studio/url';
import { CATEGORIES } from '@/domain/catalog/schema';

const state = () => useStudio.getState();

describe('studio selection', () => {
  beforeEach(resetStudio);

  it('turns a piece on the first tap and opens it on the second', () => {
    state().tapPiece(0);
    expect(state()).toMatchObject({ stage: 'browse', facing: 0 });
    state().tapPiece(0);
    expect(state()).toMatchObject({
      stage: 'detail',
      selection: { productId: 'halo-bomber', colorId: 'lilac', sizeId: 'm' },
      compareSizeId: 'xxl',
    });
  });

  it('carries one colour and size through every room', () => {
    state().open({ productId: 'halo-bomber' });
    state().selectColor('ink');
    state().selectSize('l');
    const before = state().selection;
    state().enterRoom('photo');
    state().enterRoom('avatar');
    state().back();
    expect(state().selection).toEqual(before);
    expect(before).toEqual({ productId: 'halo-bomber', colorId: 'ink', sizeId: 'l' });
  });

  it('keeps its place on the rail when a piece is closed', () => {
    const index = piecesIn('tops').findIndex((p) => p.product.id === 'anchor-tee');
    state().tapPiece(index);
    state().tapPiece(index);
    state().back();
    expect(state()).toMatchObject({ stage: 'browse', facing: index, selection: null });
    expect(state().position.tops).toBe(index);
  });

  it('keeps on what was tried while another piece is chosen', () => {
    state().tryOn({ productId: 'halo-bomber', colorId: 'ink' });
    state().selectSize('l');
    state().swap({ productId: 'orbit-low' });
    expect(state()).toMatchObject({ stage: 'fitting', room: 'avatar', category: 'shoes', selection: { productId: 'orbit-low' } });
    expect(state().worn).toEqual({ upper: { productId: 'halo-bomber', colorId: 'ink', sizeId: 'l' } });
    state().swap({ productId: 'drift-jean' });
    expect(state().worn.feet).toMatchObject({ productId: 'orbit-low' });
    // Trying another top replaces the first one.
    state().swap({ productId: 'anchor-tee' });
    state().back();
    expect(state().worn.upper).toMatchObject({ productId: 'anchor-tee' });
  });

  it('leaves a part bare once it has been taken off', () => {
    state().tryOn({ productId: 'halo-bomber' });
    state().takeOff('feet');
    expect(state().worn.feet).toBeNull();
  });

  it('leaves the photo room only for a piece it cannot take', () => {
    state().open({ productId: 'halo-bomber' });
    state().enterRoom('photo');
    state().swap({ productId: 'drift-jean' });
    expect(state()).toMatchObject({ stage: 'fitting', room: 'photo' });
    state().swap({ productId: 'orbit-low' });
    expect(state()).toMatchObject({ stage: 'fitting', room: 'avatar' });
  });

  it('never compares a size with itself', () => {
    state().open({ productId: 'halo-bomber' });
    state().selectSize('xxl');
    expect(state()).toMatchObject({ selection: { sizeId: 'xxl' }, compareSizeId: 'm' });
    state().selectCompareSize('xxl');
    expect(state()).toMatchObject({ selection: { sizeId: 'm' }, compareSizeId: 'xxl' });
    state().selectCompareSize(null);
    state().selectCompareSize('m');
    expect(state()).toMatchObject({ selection: { sizeId: 'm' }, compareSizeId: null });
  });

  it('ignores a colour the product does not come in', () => {
    state().open({ productId: 'halo-bomber' });
    state().selectColor('clay');
    expect(state().selection?.colorId).toBe('lilac');
  });

  it('drops measurements that came from another body', () => {
    state().setBody('chest', 101, 'measured');
    state().setPreset('woman');
    expect(state().profile).toMatchObject({ measured: [], dimensions: { chest: 94 } });
  });

  it('centres the body volume slider on the default body', () => {
    expect(volumeOf(state().profile)).toBe(0.5);
    state().setVolume(1);
    expect(state().profile.dimensions).toMatchObject({ chest: 124, waist: 120, hip: 124, shoulder: 45 });
  });
});

describe('address bar', () => {
  beforeEach(resetStudio);

  it('round-trips a comparison', () => {
    state().open({ productId: 'field-overshirt', colorId: 'olive', sizeId: 'l' });
    state().enterRoom('avatar');
    const search = toSearch(state());
    expect(search).toBe('?item=field-overshirt&color=olive&size=l&room=avatar&vs=xxl');
    const { stage, room, selection, compareSizeId } = state();
    expect(fromSearch(search)).toMatchObject({ stage, room, selection, compareSizeId });
  });

  it('moves the rail to the piece a link names', () => {
    state().hydrate(fromSearch('?item=mason-chore-coat&color=indigo'));
    const index = piecesIn('tops').findIndex((p) => p.product.id === 'mason-chore-coat');
    expect(index).toBeGreaterThan(0);
    expect(state()).toMatchObject({ facing: index, position: { tops: index } });
  });

  it('never contains a body measurement', () => {
    state().open({ productId: 'halo-bomber' });
    state().setBody('chest', 113, 'measured');
    state().enterRoom('avatar');
    expect(toSearch(state())).not.toContain('113');
  });

  it('opens the rack for nonsense', () => {
    expect(fromSearch('?item=../../etc&room=photo')).toMatchObject({ stage: 'browse', selection: null });
    expect(fromSearch('?rail=nope')).toMatchObject({ category: 'tops' });
  });

  it('shows each style once when a category is full enough', () => {
    for (const category of CATEGORIES) expect(piecesIn(category)).toHaveLength(catalog.inCategory(category).length);
  });

  it('opens a skirt on the woman mannequin, unless a body was already chosen', () => {
    useStudio.getState().open({ productId: 'lumen-pleat-skirt' });
    useStudio.getState().enterRoom('avatar');
    expect(useStudio.getState().profile.presetId).toBe('woman');

    useStudio.getState().setPreset('man');
    useStudio.getState().back();
    useStudio.getState().enterRoom('avatar');
    expect(useStudio.getState().profile.presetId).toBe('man');
  });
});
