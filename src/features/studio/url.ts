import { catalog } from '@/content';
import { categorySchema } from '@/domain/catalog/schema';
import { openCategories, pieceIndex } from './pieces';
import { suggestCompareSize, type StudioState } from './store';

type Location = Pick<StudioState, 'stage' | 'category' | 'selection' | 'compareSizeId' | 'room'>;

/**
 * The address bar holds the selection, so a look can be shared, reloaded, or
 * left with the back button. Body measurements are never put in a URL.
 */
export function toSearch({ stage, category, selection, compareSizeId, room }: Location): string {
  const q = new URLSearchParams();
  if (stage === 'browse' || !selection) {
    if (category !== 'tops') q.set('rail', category);
  } else {
    q.set('item', selection.productId);
    q.set('color', selection.colorId);
    q.set('size', selection.sizeId);
    if (stage === 'fitting') {
      q.set('room', room);
      if (room === 'avatar') q.set('vs', compareSizeId ?? 'none');
    }
  }
  const search = q.toString();
  return search ? `?${search}` : '';
}

/** Reads a URL that anyone could have edited. Unknown values fall back. */
export function fromSearch(search: string): Partial<StudioState> {
  const q = new URLSearchParams(search);
  const itemId = q.get('item');
  const selection = itemId
    ? catalog.resolve({ productId: itemId, colorId: q.get('color') ?? undefined, sizeId: q.get('size') ?? undefined })
    : undefined;
  if (!selection) {
    const category = categorySchema.safeParse(q.get('rail'));
    const open = openCategories();
    const wanted = category.success && open.includes(category.data) ? category.data : (open[0] ?? 'tops');
    return { stage: 'browse', category: wanted, selection: null, facing: null };
  }
  const { product, colorway, size } = selection;
  const vs = q.get('vs');
  const compare =
    vs === 'none' ? null : (product.sizes.find((s) => s.id === vs && s.id !== size.id)?.id ?? suggestCompareSize(selection));
  const room = q.get('room');
  return {
    stage: room === 'avatar' || room === 'photo' ? 'fitting' : 'detail',
    room: room === 'photo' ? 'photo' : 'avatar',
    category: product.category,
    selection: { productId: product.id, colorId: colorway.id, sizeId: size.id },
    compareSizeId: compare,
    facing: pieceIndex(product.id, colorway.id),
  };
}
