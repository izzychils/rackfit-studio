import { no, ok } from '../replies.ts';
import { leftOf, productOf, state } from '../state.ts';
import type { Ask } from '../types.ts';

interface Cell {
  colour_id: string;
  size_id: string;
}

/** How many are left. */
export function stock({ path, method, body, query }: Ask): Response | null {
  if (path === '/stock/low') {
    const most = Number(query.get('at_most') ?? 5);
    const items = state.products
      .flatMap((p) =>
        p.colorways.flatMap((c) =>
          p.sizes.map((s) => ({
            product_id: p.id,
            product_name: p.name,
            colour_id: c.id,
            colour_label: c.label,
            size_id: s.id,
            size_label: s.label,
            quantity: leftOf(p.id, c.id, s.id),
          })),
        ),
      )
      .filter((r) => r.quantity <= most)
      .sort((a, b) => a.quantity - b.quantity);
    return ok('Low stock retrieved.', { items, total: items.length });
  }
  const [, id, adjust] = /^\/products\/([\w-]+)\/stock(\/adjust)?$/.exec(path) ?? [];
  if (!id) return null;
  const product = productOf(id);
  if (!product) return no(404, 'Product not found.');
  const grid = (state.stock[product.id] ??= {});
  const set = ({ colour_id, size_id }: Cell, quantity: number) => ((grid[colour_id] ??= {})[size_id] = quantity);
  if (method === 'PUT') for (const i of body['items'] as (Cell & { quantity: number })[]) set(i, i.quantity);
  if (adjust) {
    const cell = body as unknown as Cell & { change: number };
    const next = leftOf(product.id, cell.colour_id, cell.size_id) + cell.change;
    if (next < 0) return no(409, 'There are not that many left.', { code: 'NOT_ENOUGH' });
    set(cell, next);
  }
  return ok('Stock retrieved.', { stock: grid });
}
