import { z, type ZodType } from 'zod';
import {
  adminProductSchema,
  auditRowSchema,
  categorySchema,
  deliverySettingsSchema,
  discountSchema,
  orderSchema,
  orderSummarySchema,
  overviewSchema,
  pageOf,
  productDetailSchema,
  settingsSchema,
  staffMemberSchema,
  staffSessionSchema,
  stockMoveSchema,
  type ProductForm,
  type ShopSettings,
} from '@/domain/shop/contract';
import type { OrderStatus } from '@/domain/shop/order-status';
import type { Role } from '@/domain/shop/roles';
import { callShop, nothing } from '@/features/cart/api';
import { ApiFailure } from '@/lib/api';

/** Called when the server no longer accepts who we are. The session store listens. */
let onTurnedAway: () => void = () => {};
export const whenTurnedAway = (listener: () => void): void => {
  onTurnedAway = listener;
};

async function call<T>(path: string, schema: ZodType<T>, method = 'GET', body?: unknown): Promise<T> {
  try {
    return await callShop(`/admin${path}`, schema, { method, body });
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 401) onTurnedAway();
    throw error;
  }
}

const id = encodeURIComponent;
const query = (values: Record<string, string | number>): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== '' && value !== 0) search.set(key, String(value));
  return search.size > 0 ? `?${search}` : '';
};

export const sessionApi = {
  read: () => call('/session', staffSessionSchema),
  demo: (role: Role) => call('/demo', nothing, 'POST', { role }),
  setup: (code: string) => call('/setup', nothing, 'POST', { code }),
};

export const overviewApi = { read: () => call('/overview', overviewSchema) };

export const productsApi = {
  list: (filters: { q: string; status: string; category: string }) =>
    call(`/products${query(filters)}`, z.array(adminProductSchema)),
  get: (product: string) => call(`/products/${id(product)}`, productDetailSchema),
  create: (body: ProductForm & { id: string }) => call('/products', productDetailSchema, 'POST', body),
  update: (product: string, body: ProductForm & { version: number }) =>
    call(`/products/${id(product)}`, productDetailSchema, 'PATCH', body),
  setStatus: (product: string, body: { status: string; version: number }) =>
    call(`/products/${id(product)}/status`, productDetailSchema, 'POST', body),
  addPicture: (file: File) => {
    const body = new FormData();
    body.set('picture', file);
    return call('/pictures', z.object({ url: z.string() }), 'POST', body);
  },
};

export const variantsApi = {
  update: (variant: string, body: { sku: string; priceKobo: number; active: boolean; version: number }) =>
    call(`/variants/${id(variant)}`, nothing, 'PATCH', body),
  history: (variant: string) => call(`/variants/${id(variant)}/stock`, z.array(stockMoveSchema)),
  adjust: (variant: string, body: { change: number; reason: string; note: string }) =>
    call(`/variants/${id(variant)}/stock`, nothing, 'POST', body),
};

const categories = z.array(categorySchema);
export interface CategoryInput {
  name: string;
  parentId: string | null;
  active: boolean;
}
export const categoriesApi = {
  list: () => call('/categories', categories),
  add: (body: CategoryInput) => call('/categories', categories, 'POST', body),
  update: (category: string, body: CategoryInput) => call(`/categories/${id(category)}`, categories, 'PATCH', body),
};

const order = (key: string, step = '') => `/orders/${id(key)}${step}`;
export const ordersApi = {
  list: (filters: { view: string; q: string; page: number }) => call(`/orders${query(filters)}`, pageOf(orderSummarySchema)),
  get: (key: string) => call(order(key), orderSchema),
  move: (key: string, body: { status: OrderStatus; reason: string; version: number }) =>
    call(order(key, '/status'), orderSchema, 'POST', body),
  setDates: (key: string, body: { from: string; to: string; reason: string; version: number }) =>
    call(order(key, '/eta'), orderSchema, 'POST', body),
  settle: (key: string, body: { decision: 'accept' | 'cancel'; reason: string; version: number }) =>
    call(order(key, '/settle'), orderSchema, 'POST', body),
};

export interface PolicyInput {
  name: string;
  states: string[];
  feeKobo: number;
  minDays: number;
  maxDays: number;
  cutoffHour: number;
  active: boolean;
}
export const deliveryApi = {
  read: () => call('/delivery', deliverySettingsSchema),
  add: (body: PolicyInput) => call('/delivery', deliverySettingsSchema, 'POST', body),
  update: (policy: string, body: PolicyInput) => call(`/delivery/${id(policy)}`, deliverySettingsSchema, 'PATCH', body),
  close: (day: string, note: string) => call('/closed-days', deliverySettingsSchema, 'POST', { day, note }),
  open: (day: string) => call('/closed-days', deliverySettingsSchema, 'DELETE', { day }),
};

const staff = z.array(staffMemberSchema);
export const staffApi = {
  list: () => call('/staff', staff),
  add: (body: { email: string; role: Role }) => call('/staff', staff, 'POST', body),
  change: (user: string, role: Role) => call(`/staff/${id(user)}`, staff, 'PATCH', { role }),
  remove: (user: string) => call(`/staff/${id(user)}`, staff, 'DELETE'),
};

export const auditApi = { list: (page: number) => call(`/audit${query({ page })}`, pageOf(auditRowSchema)) };

export const settingsApi = {
  read: () => call('/settings', settingsSchema),
  save: (body: ShopSettings) => call('/settings', settingsSchema, 'PATCH', body),
  discounts: () => call('/discounts', z.array(discountSchema)),
  saveDiscount: (body: {
    code: string;
    percent: number;
    amountKobo: number;
    minimumKobo: number;
    maxUses: number | null;
    active: boolean;
  }) => call('/discounts', z.array(discountSchema), 'POST', body),
};
