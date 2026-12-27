import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { API_CATEGORIES } from '../../../src/domain/catalog/feed.ts';
import { colorwaySchema, productFields, productSchema } from '../../../src/domain/catalog/schema.ts';
import { no, ok, paged } from '../replies.ts';
import { CLOUD, emptyStock, productOf, state, toColour } from '../state.ts';
import type { Ask, Colour, Listed } from '../types.ts';

/** The API refuses fields it does not know, so a typo never silently does nothing. */
const { stock: _stock, ...fields } = productFields;
const colourSchema = z.strictObject({ ...colorwaySchema.shape, sortOrder: z.number().optional() });
const product = z.strictObject({
  ...fields,
  category: z.enum(API_CATEGORIES),
  compareSizeIds: z.tuple([z.string(), z.string()]).nullish(),
  colorways: z.array(colourSchema).min(1),
  isActive: z.boolean().default(true),
  sortOrder: z.number().default(0),
});
const change = z.strictObject({ ...product.shape, colorways: z.never() }).partial();

const wrong = (error: z.ZodError) =>
  no(422, 'Validation error.', { errors: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) });
/** Rules between fields, checked on the product as a whole. */
const brokenRules = (p: unknown) => productSchema.safeParse(p).error;

/** Saves one product. Colours it had before keep their pictures. */
function put(input: z.output<typeof product>): Listed {
  const old = productOf(input.id);
  const next: Listed = {
    ...input,
    compareSizeIds: input.compareSizeIds ?? undefined,
    uuid: old?.uuid ?? randomUUID(),
    colorways: input.colorways.map(({ photo: _photo, picture: _picture, ...c }, i) => {
      const had = old?.colorways.find((o) => o.id === c.id);
      return toColour(input.id, {
        ...c,
        picture: had?.picture,
        sortOrder: c.sortOrder ?? i,
        garmentImageUrl: had?.garmentImageUrl ?? null,
      });
    }),
  };
  state.products = [...state.products.filter((p) => p !== old), next];
  // A new one is sold out until somebody counts it.
  state.stock[next.id] ??= emptyStock(next);
  return next;
}

function bring(list: unknown): Response {
  const read = z.array(product).max(500).safeParse(list);
  if (!read.success) return wrong(read.error);
  for (const p of read.data) {
    const broken = brokenRules(p);
    if (broken) return wrong(broken);
  }
  const updated = read.data.filter((p) => productOf(p.id)).map((p) => p.id);
  const all = read.data.map((p) => put(p).id);
  return ok(`Imported ${all.length} products.`, { created: all.filter((id) => !updated.includes(id)), updated });
}

function colourways(ask: Ask, found: Listed, id: string | undefined, picture: string | undefined): Response {
  const save = (colorways: Colour[]) => (found.colorways = colorways);
  if (!id) {
    const read = colourSchema.safeParse(ask.body);
    if (!read.success) return wrong(read.error);
    if (found.colorways.some((c) => c.id === read.data.id))
      return no(409, `This product already has a colourway '${read.data.id}'.`);
    const added = toColour(found.id, { ...read.data, sortOrder: found.colorways.length, garmentImageUrl: null });
    save([...found.colorways, added]);
    state.stock[found.id] = { ...emptyStock(found), ...state.stock[found.id] };
    return ok('Colourway created successfully.', added, 201);
  }
  const colour = found.colorways.find((c) => c.id === id);
  if (!colour) return no(404, 'Colourway not found.');
  if (picture) {
    const file = ask.form?.get('file');
    if (ask.method === 'POST' && !(file instanceof Blob)) return no(400, 'Send the picture in a field called file.');
    const url = ask.method === 'POST' ? `${CLOUD}/garments/${colour.variantId}.png` : null;
    if (picture === 'picture') colour.picture = url ?? undefined;
    else Object.assign(colour, { garmentImageUrl: url, photo: url !== null });
    return ok('Picture saved successfully.', colour);
  }
  if (ask.method === 'DELETE') {
    if (found.colorways.length === 1) return no(400, 'A product keeps at least one colour.');
    save(found.colorways.filter((c) => c !== colour));
    return ok('Colourway deleted successfully.');
  }
  const read = colourSchema.partial().safeParse(ask.body);
  if (!read.success) return wrong(read.error);
  // Only what was sent. The schema fills in the rest.
  for (const key of Object.keys(ask.body)) Object.assign(colour, { [key]: read.data[key as keyof typeof read.data] });
  return ok('Colourway updated successfully.', colour);
}

export async function products(ask: Ask): Promise<Response | null> {
  if (!ask.path.startsWith('/products')) return null;
  const [, , id, part, colour, picture] = ask.path.split('/');
  if (!id && ask.method === 'GET') {
    const text = ask.query.get('search')?.toLowerCase() ?? '';
    const active = ask.query.get('is_active');
    const found = state.products
      .filter((p) => [p.id, p.name, p.material].join(' ').toLowerCase().includes(text))
      .filter((p) => active === null || String(p.isActive) === active)
      .toSorted((a, b) => a.sortOrder - b.sortOrder);
    return paged('Products retrieved successfully.', 'products', found, ask.query);
  }
  if (id === 'import') return bring(ask.body['products']);
  if (!id) {
    const read = product.safeParse(ask.body);
    if (!read.success) return wrong(read.error);
    if (productOf(read.data.id)) return no(409, `A product with id '${read.data.id}' already exists.`);
    const broken = brokenRules(read.data);
    return broken ? wrong(broken) : ok('Product created successfully.', put(read.data), 201);
  }
  const found = productOf(id);
  if (!found) return no(404, 'Product not found.');
  if (part === 'colourways') return colourways(ask, found, colour, picture);
  if (ask.method === 'DELETE') {
    state.products = state.products.filter((p) => p !== found);
    return ok('Product deleted successfully.');
  }
  if (ask.method === 'PATCH') {
    const read = change.safeParse(ask.body);
    if (!read.success) return wrong(read.error);
    const next = { ...found, ...ask.body };
    const broken = brokenRules(next);
    if (broken) return wrong(broken);
    Object.assign(found, ask.body);
  }
  return ok('Product retrieved successfully.', found);
}
