import type { z } from 'zod';
import { MODES, productSchema } from '@/domain/catalog/schema';
import { FIT_POINTS } from '@/domain/measurements';
import type { FieldError } from '@/lib/api';
import type { AdminProduct, NewProduct, ProductDraft } from '../api';
import { readAmount } from '../parts/money';
import { isPriced, type Fields } from './product-fields';
import { toSlug, trimOf } from './slug';

export type Read<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

/** An empty box is not zero. */
const numberOf = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text.replace(',', '.')));

/** Photo try-on only knows clothes. */
export const wearsPhotos = (category: Fields['category']): boolean => category !== 'shoes' && category !== 'accessories';

function say(issue: z.core.$ZodIssue): string {
  const [first, second] = issue.path;
  if (first === 'id') return 'Use small letters, numbers and single dashes, like halo-bomber.';
  if (first === 'easeBands')
    return second === undefined ? 'Mark at least one point as important.' : 'The first number has to be below the second.';
  if (issue.code === 'invalid_type') return 'Write a number.';
  if (issue.code === 'too_small') return issue.origin === 'string' ? 'Fill this in.' : 'Use a larger number.';
  if (issue.code === 'too_big') return 'Use a smaller number.';
  if (issue.message === 'duplicate size id') return 'Two sizes have the same name.';
  if (issue.message === 'duplicate colour id') return 'Two colours have the same name.';
  return issue.message;
}

/** Turns the form into what the API takes, by the catalogue's own rules, so most mistakes never leave the page. */
export function readFields(f: Fields, before: AdminProduct | null): Read<NewProduct> {
  const errors: FieldError[] = [];
  const typed = readAmount(f.price);
  // Leaving a sample price alone is fine. Taking a real one away is not.
  const untouched = f.price.trim() === '' && before && !isPriced(before.price) ? before.price : null;
  if (typed === null && !untouched) errors.push({ field: 'price', message: 'Write a price in naira, like 45000.' });

  const sizes = f.sizes.map((s) => ({
    id: s.id ?? toSlug(s.label),
    label: s.label.trim(),
    system: f.system,
    garment: Object.fromEntries(
      f.points.flatMap((p) => {
        const text = s.garment[p]?.trim();
        return text ? [[p, numberOf(text)]] : [];
      }),
    ),
    ...(f.system === 'EU' && s.foot.trim() && { footLengthMm: numberOf(s.foot) }),
    provenance: f.provenance,
    available: s.available,
  }));
  const known = new Set(sizes.map((s) => s.id));
  const colours = f.colors.map((c) => ({
    id: toSlug(c.label),
    label: c.label.trim(),
    hex: c.hex.toLowerCase(),
    trimHex: trimOf(c.hex),
    available: true,
  }));
  const draft = {
    id: f.id,
    name: f.name.trim(),
    category: f.category,
    summary: f.summary.trim(),
    material: f.material.trim(),
    stretch: f.stretch || null,
    price: untouched ?? { amount: typed ?? 0, currency: 'NGN', placeholder: false },
    hero: f.hero,
    fresh: f.fresh,
    modes: MODES.filter((m) => f.modes.includes(m) && (m !== 'photo' || wearsPhotos(f.category))),
    sizes,
    defaultSizeId: sizes[f.sizes.findIndex((s) => s.key === f.usual)]?.id ?? sizes[0]?.id,
    compareSizeIds: before?.compareSizeIds?.every((id) => known.has(id)) ? before.compareSizeIds : undefined,
    easeBands: Object.fromEntries(
      FIT_POINTS.flatMap((p) => {
        const band = f.bands[p];
        if (!band || (band.min.trim() === '' && band.max.trim() === '')) return [];
        return [[p, { min: numberOf(band.min), max: numberOf(band.max), critical: band.critical }]];
      }),
    ),
    asset: {
      kind: f.kind,
      finish: f.finish,
      version: before?.asset.version ?? 1,
      coversFootCm: f.category === 'shoes' ? numberOf(f.covers || '0') : 0,
      fittedSizeIds: (before?.asset.fittedSizeIds ?? []).filter((id) => known.has(id)),
    },
    rights: { owner: f.owner.trim(), license: f.license.trim() },
  };
  const parsed = productSchema.safeParse({ ...draft, colorways: before?.colorways ?? colours });
  for (const issue of parsed.error?.issues ?? []) {
    const field = issue.path.join('.');
    // An empty name makes an empty id. One message about it is enough.
    if (/\.id$/.test(field))
      errors.push({ field: field.replace(/id$/, 'label'), message: 'Give it a name with letters or numbers.' });
    else if (field !== 'defaultSizeId') errors.push({ field, message: say(issue) });
  }
  if (!/^-?\d{1,6}$/.test(f.sortOrder.trim())) errors.push({ field: 'sortOrder', message: 'Use a whole number.' });
  if (!parsed.success || errors.length > 0) return { ok: false, errors };
  const { stock: _stock, colorways: _colorways, ...product } = parsed.data;
  return { ok: true, value: { ...product, colorways: colours, isActive: f.isActive, sortOrder: Number(f.sortOrder) } };
}

/** The same whatever order the fields were written in. */
const plain = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) =>
    typeof v === 'object' && v !== null && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

/** Only what is different, because the API changes only what it is sent. */
export function changesIn({ id: _id, colorways: _colorways, ...draft }: NewProduct, before: AdminProduct): Partial<ProductDraft> {
  const whole = { ...draft, compareSizeIds: draft.compareSizeIds ?? null };
  const was = { ...before, compareSizeIds: before.compareSizeIds ?? null };
  return Object.fromEntries(Object.entries(whole).filter(([key, value]) => plain(value) !== plain(was[key as keyof typeof was])));
}
