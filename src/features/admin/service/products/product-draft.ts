import { PRODUCT_MODES, type AdminProduct, type ProductDraft, type ProductMode } from '../api';

/** The product form as it is typed: every box is text until it is sent. */
export interface ProductFields {
  id: string;
  name: string;
  description: string;
  category: string;
  price: string;
  currency: string;
  sizes: string;
  modes: readonly ProductMode[];
  is_active: boolean;
  sort_order: string;
}

export const BLANK: ProductFields = {
  id: '',
  name: '',
  description: '',
  category: '',
  price: '',
  currency: 'NGN',
  sizes: '',
  modes: PRODUCT_MODES,
  is_active: true,
  sort_order: '0',
};

export const toFields = (p: AdminProduct): ProductFields => ({
  id: p.id,
  name: p.name,
  description: p.description ?? '',
  category: p.category ?? '',
  price: p.price === null ? '' : String(p.price),
  currency: p.currency,
  sizes: p.sizes.join(', '),
  modes: p.modes,
  is_active: p.is_active,
  sort_order: String(p.sort_order),
});

/** "Halo Bomber!" becomes "halo-bomber". */
export const toSlug = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '');

export type FieldErrors = Partial<Record<keyof ProductFields, string>>;

/** The API's own rules, checked first so most mistakes never leave the page. */
export function readFields(fields: ProductFields): { draft: ProductDraft } | { errors: FieldErrors } {
  const errors: FieldErrors = {};
  const price = fields.price.replaceAll(',', '').trim();
  const currency = fields.currency.trim().toUpperCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.id) || fields.id.length > 64)
    errors.id = 'Use small letters, numbers and single dashes, like halo-bomber.';
  if (!fields.name.trim()) errors.name = 'Give it a name.';
  if (price && !/^\d{1,10}(\.\d{1,2})?$/.test(price)) errors.price = 'Use a number, like 45000 or 45000.50.';
  if (!/^[A-Z]{3}$/.test(currency)) errors.currency = 'Three letters, like NGN.';
  if (!/^-?\d{1,6}$/.test(fields.sort_order.trim())) errors.sort_order = 'Use a whole number.';
  if (Object.keys(errors).length > 0) return { errors };
  return {
    draft: {
      id: fields.id,
      name: fields.name.trim(),
      description: fields.description.trim() || null,
      category: fields.category.trim() || null,
      price: price ? Number(price) : null,
      currency,
      sizes: [
        ...new Set(
          fields.sizes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ],
      modes: PRODUCT_MODES.filter((m) => fields.modes.includes(m)),
      is_active: fields.is_active,
      sort_order: Number(fields.sort_order),
    },
  };
}

/** Only what is different, because the API changes only what it is sent. */
export function changesIn(draft: ProductDraft, before: AdminProduct): Partial<ProductDraft> {
  return Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof ProductDraft])),
  );
}
