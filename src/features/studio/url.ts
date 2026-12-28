import { catalog } from '@/content';
import { categorySchema } from '@/domain/catalog/schema';
import { findLook, leadOf, type Keep } from './look';
import { openCategories, pieceIndex } from './pieces';
import { lookOn, useStudio, type StudioState } from './store';

type Location = Pick<StudioState, 'stage' | 'category' | 'selection' | 'compareSizeId' | 'room' | 'worn' | 'styled'>;

/**
 * The address bar holds the selection, so a look can be shared, reloaded, or
 * left with the back button. While a look is on, its id is there too, and it
 * goes as soon as anything about the look is changed. Body measurements are
 * never put in a URL.
 */
export function toSearch(state: Location): string {
  const { stage, category, selection, compareSizeId, room } = state;
  const q = new URLSearchParams();
  if (stage === 'browse' || !selection) {
    if (category !== 'tops') q.set('rail', category);
  } else {
    const look = stage === 'fitting' && lookOn(state);
    if (look) q.set('look', look.id);
    q.set('item', selection.productId);
    q.set('color', selection.colorId);
    q.set('size', selection.sizeId);
    if (stage === 'fitting') {
      q.set('room', room);
      if (room === 'avatar' && compareSizeId) q.set('vs', compareSizeId);
    }
  }
  const search = q.toString();
  return search ? `?${search}` : '';
}

/** The look an address asks for, and the piece of it to open on. */
function lookIn(q: URLSearchParams) {
  const look = findLook(q.get('look'));
  const lead = look && leadOf(look, q.get('item'));
  const keep: Keep = q.get('keep') === 'mine' ? 'mine' : 'look';
  return lead && { look, lead, keep };
}

/**
 * Takes the studio to an address. A look in it goes on exactly as it is in the
 * lookbook, whatever was worn before.
 */
export function arrive(search: string): void {
  const asked = lookIn(new URLSearchParams(search));
  if (asked) useStudio.getState().wearLook(asked.look, asked.keep);
  useStudio.getState().hydrate(fromSearch(search));
}

/** Reads a URL that anyone could have edited. Unknown values fall back. */
export function fromSearch(search: string): Partial<StudioState> {
  const q = new URLSearchParams(search);
  const itemId = q.get('item');
  const lead = lookIn(q)?.lead;
  const wanted = lead ?? (itemId ? { productId: itemId, colorId: q.get('color') ?? undefined } : undefined);
  // A size belongs to the piece that was named, not to another one from the look.
  const sizeId = wanted?.productId === itemId ? (q.get('size') ?? undefined) : undefined;
  const selection = wanted && catalog.resolve({ ...wanted, sizeId });
  if (!selection) {
    const category = categorySchema.safeParse(q.get('rail'));
    const open = openCategories();
    const wanted = category.success && open.includes(category.data) ? category.data : (open[0] ?? 'tops');
    return { stage: 'browse', category: wanted, selection: null, facing: null };
  }
  const { product, colorway, size } = selection;
  const vs = q.get('vs');
  const compare = product.sizes.find((s) => s.id === vs && s.id !== size.id)?.id ?? null;
  const room = q.get('room');
  return {
    stage: lead || room === 'avatar' || room === 'photo' ? 'fitting' : 'detail',
    room: room === 'photo' ? 'photo' : 'avatar',
    category: product.category,
    selection: { productId: product.id, colorId: colorway.id, sizeId: size.id },
    compareSizeId: compare,
    facing: pieceIndex(product.id, colorway.id),
  };
}
