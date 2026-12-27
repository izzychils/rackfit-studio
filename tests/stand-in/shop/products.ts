import { no, ok } from '../replies.ts';
import { state } from '../state.ts';
import type { Ask, Listed } from '../types.ts';

/** What the public list leaves out: everything only the dashboard should see. */
function forSale({ uuid: _uuid, isActive: _active, sortOrder: _order, colorways, ...p }: Listed) {
  return {
    ...p,
    colorways: colorways.map(({ uuid: _u, variantId: _v, garmentImageUrl: _g, sortOrder: _s, ...c }) => c),
    stock: state.stock[p.id] ?? {},
  };
}

export function products(ask: Ask): Response | null {
  if (!ask.path.startsWith('/products')) return null;
  const all = state.products.filter((p) => p.isActive).toSorted((a, b) => a.sortOrder - b.sortOrder);
  const id = ask.path.split('/')[2];
  if (!id) return ok('Products retrieved successfully.', { products: all.map(forSale), total: all.length });
  const found = all.find((p) => p.id === id);
  return found ? ok('Product retrieved successfully.', forSale(found)) : no(404, 'Product not found.');
}
