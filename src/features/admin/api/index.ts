import { z } from 'zod';
import { adminCall, json, openCall, refreshShop } from './client';
import {
  accountSchema,
  adminSchema,
  loginSchema,
  productPageSchema,
  productSchema,
  statsSchema,
  teamSchema,
  tryOnPageSchema,
  uploadSchema,
  type AdminProduct,
  type Colourway,
} from './schemas';

export * from './schemas';

/** For replies whose data the dashboard does not use. */
const ignored = z.unknown();
const id = encodeURIComponent;

function query(values: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') search.set(key, String(value));
  return search.size > 0 ? `?${search}` : '';
}

/** Runs a change, then has the shop pick it up. */
async function changing<T>(change: Promise<T>): Promise<T> {
  const result = await change;
  await refreshShop();
  return result;
}

export type ProductDraft = Omit<AdminProduct, 'uuid' | 'photo_try_on' | 'colourways'>;
export type ColourwayDraft = Pick<Colourway, 'id' | 'label' | 'hex_code' | 'available' | 'sort_order'>;

export const session = {
  signIn: (email: string, password: string) => openCall('/auth/login', json('POST', { email, password }), loginSchema),
  profile: () => adminCall('/auth/profile', {}, adminSchema),
  rename: (names: { first_name: string; last_name: string }) => adminCall('/auth/profile', json('PATCH', names), adminSchema),
  changePassword: (body: { current_password: string; new_password: string; confirm_new_password: string }) =>
    adminCall('/auth/change-password', json('POST', body), ignored),
};

export const team = {
  list: () => adminCall('/auth/admins', {}, teamSchema),
  add: (body: { first_name: string; last_name: string; email: string; password: string; is_super_admin: boolean }) =>
    adminCall('/auth/admins', json('POST', body), adminSchema),
  setActive: (admin: string, active: boolean) =>
    adminCall(`/auth/admins/${id(admin)}/${active ? 'activate' : 'deactivate'}`, { method: 'POST' }, adminSchema),
};

export interface ProductQuery {
  page: number;
  page_size: number;
  search?: string | undefined;
  is_active?: boolean | undefined;
}

export const products = {
  list: (q: ProductQuery) => adminCall(`/products${query({ ...q })}`, {}, productPageSchema),
  get: (product: string) => adminCall(`/products/${id(product)}`, {}, productSchema),
  create: (body: ProductDraft & { colourways?: readonly ColourwayDraft[] }) =>
    changing(adminCall('/products', json('POST', body), productSchema)),
  update: (product: string, body: Partial<ProductDraft>) =>
    changing(adminCall(`/products/${id(product)}`, json('PATCH', body), productSchema)),
  remove: (product: string) => changing(adminCall(`/products/${id(product)}`, { method: 'DELETE' }, ignored)),
};

const colour = (product: string, colourway: string) => `/products/${id(product)}/colourways/${id(colourway)}`;

export const colourways = {
  add: (product: string, body: ColourwayDraft) =>
    changing(adminCall(`/products/${id(product)}/colourways`, json('POST', body), ignored)),
  update: (product: string, colourway: string, body: Partial<ColourwayDraft>) =>
    changing(adminCall(colour(product, colourway), json('PATCH', body), ignored)),
  remove: (product: string, colourway: string) => changing(adminCall(colour(product, colourway), { method: 'DELETE' }, ignored)),
  /** The browser writes the content type, because only it knows the boundary. */
  upload: (product: string, colourway: string, file: Blob, name: string) => {
    const body = new FormData();
    body.set('file', file, name);
    return changing(adminCall(`${colour(product, colourway)}/garment-image`, { method: 'POST', body }, uploadSchema));
  },
  removePicture: (product: string, colourway: string) =>
    changing(adminCall(`${colour(product, colourway)}/garment-image`, { method: 'DELETE' }, ignored)),
};

export interface TryOnQuery {
  page: number;
  page_size: number;
  status?: string | undefined;
  variant_id?: string | undefined;
  date_from?: string | undefined;
  date_to?: string | undefined;
}

export const tryOns = {
  list: (q: TryOnQuery) => adminCall(`/try-ons${query({ ...q })}`, {}, tryOnPageSchema),
  stats: (days: number) => adminCall(`/try-ons/stats${query({ days })}`, {}, statsSchema),
  account: () => adminCall('/clothsy/account', {}, accountSchema),
};
