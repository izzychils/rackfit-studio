import type { ProductInput } from '../../src/domain/catalog/schema.ts';

/** What the stand-in keeps in memory. Names are the API's, because this is its side of the wire. */

export interface Picked {
  product_id: string;
  colour_id: string;
  size_id: string;
}

export interface Address {
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
}

export interface Shopper {
  id: string;
  name: string;
  display_name: string;
  email: string;
  phone: string | null;
  default_address: Address | null;
  created_at: string;
  email_verified: boolean;
  password: string;
  /** The six digits that would have been emailed. */
  code: string | null;
  resetToken: string | null;
  /** Goes up when the password changes, which ends every session. */
  round: number;
  measurements: unknown;
  saved: Picked[];
  cart: (Picked & { id: string; quantity: number })[];
  triesLeft: number;
}

export interface Payment {
  reference: string;
  amount: number;
  status: 'pending' | 'success' | 'failed';
  created_at: string;
  paid_at: string | null;
}

export interface Order {
  id: string;
  key: string;
  shopper: string;
  order_number: string;
  status: 'processing' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
  items: (Picked & {
    product_name: string;
    colour_label: string;
    size_label: string;
    picture_url: string | null;
    unit_price: number;
    quantity: number;
    line_total: number;
  })[];
  subtotal: number;
  delivery_fee: number;
  delivery_address: Address;
  customer_note: string | null;
  pay_before: string | null;
  cancel_reason: 'unpaid' | 'customer' | 'admin' | null;
  refund_amount: number | null;
  created_at: string;
  paid_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  payments: Payment[];
  admin_note: string | null;
  attention: string | null;
}

export interface Design {
  id: string;
  shopper: string;
  title: string;
  description: string | null;
  colour_id: string;
  artwork: unknown;
  front_url: string | null;
  back_url: string | null;
  preview_url: string | null;
  status: 'draft' | 'published' | 'pending' | 'hidden';
  hidden_reason: string | null;
  likedBy: Set<string>;
  try_ons: number;
  reports: { reason: string; note: string | null; settled: boolean }[];
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export type Colour = ProductInput['colorways'][number] & {
  uuid: string;
  variantId: string;
  garmentImageUrl: string | null;
  sortOrder: number;
};
export type Listed = Omit<ProductInput, 'colorways' | 'stock'> & {
  uuid: string;
  isActive: boolean;
  sortOrder: number;
  colorways: Colour[];
};

export interface Job {
  id: string;
  shopper: string;
  key: string;
  variant: string;
  photo: Uint8Array<ArrayBuffer>;
  at: number;
}

export interface TryOnRow {
  id: string;
  variant_id: string;
  title: string;
  status: string;
  failure_code: string | null;
  simulated: boolean;
  refunded: boolean;
  created_at: string;
  finished_at: string;
  duration_seconds: number;
}

export interface Admin {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  is_super_admin: boolean;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
}

/** One request, read once. */
export interface Ask {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  form: FormData | null;
  cookies: Record<string, string>;
  bearer: string | null;
}
