import { z } from 'zod';

/**
 * What the admin API sends. Names stay as the API writes them: the dashboard is
 * a window onto that data, and one name per field makes both guides readable.
 */
export const tokensSchema = z.object({ access_token: z.string(), refresh_token: z.string() });

export const adminSchema = z.object({
  id: z.string(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  is_super_admin: z.boolean(),
  is_active: z.boolean(),
  last_login: z.string().nullable(),
  created_at: z.string().nullable(),
});
export type Admin = z.infer<typeof adminSchema>;

export const loginSchema = tokensSchema.extend({ admin: adminSchema });
export const teamSchema = z.object({ admins: z.array(adminSchema), total: z.number() });

export const colourwaySchema = z.object({
  id: z.string(),
  variant_id: z.string(),
  label: z.string(),
  hex_code: z.string().nullable(),
  available: z.boolean(),
  garment_image_url: z.string().nullable(),
  sort_order: z.number(),
});
export type Colourway = z.infer<typeof colourwaySchema>;

export const PRODUCT_MODES = ['rack', 'avatar', 'photo'] as const;
export type ProductMode = (typeof PRODUCT_MODES)[number];

export const productSchema = z.object({
  id: z.string(),
  uuid: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  price: z.number().nullable(),
  currency: z.string(),
  sizes: z.array(z.string()),
  modes: z.array(z.enum(PRODUCT_MODES)),
  photo_try_on: z.boolean(),
  is_active: z.boolean(),
  sort_order: z.number(),
  colourways: z.array(colourwaySchema),
});
export type AdminProduct = z.infer<typeof productSchema>;

const paginationSchema = z.object({ page: z.number(), page_size: z.number(), total: z.number(), total_pages: z.number() });
export type Pagination = z.infer<typeof paginationSchema>;

export const productPageSchema = z.object({ products: z.array(productSchema), pagination: paginationSchema });

/** The reply to an upload is the colour, plus what the server made of the picture. */
export const uploadSchema = colourwaySchema.extend({
  image: z.object({ width: z.number(), height: z.number(), format: z.string(), bytes: z.number() }).optional(),
});

export const TRY_ON_STATUSES = ['pending', 'ready', 'failed', 'expired'] as const;
export const tryOnSchema = z.object({
  id: z.string(),
  variant_id: z.string(),
  title: z.string().nullable(),
  status: z.enum(TRY_ON_STATUSES),
  failure_code: z.string().nullable(),
  simulated: z.boolean(),
  refunded: z.boolean(),
  created_at: z.string(),
  finished_at: z.string().nullable(),
  duration_seconds: z.number().nullable(),
});
export type TryOnRecord = z.infer<typeof tryOnSchema>;
export const tryOnPageSchema = z.object({ try_ons: z.array(tryOnSchema), pagination: paginationSchema });

const daySchema = z.object({
  date: z.string(),
  started: z.number(),
  ready: z.number(),
  /** Includes the ones that timed out. */
  failed: z.number(),
  timed_out: z.number(),
  pending: z.number(),
  simulated: z.number(),
  credits_used: z.number(),
});
export type Day = z.infer<typeof daySchema>;

export const statsSchema = z.object({
  days: z.number(),
  series: z.array(daySchema),
  totals: z.object({
    started: z.number(),
    ready: z.number(),
    failed: z.number(),
    timed_out: z.number(),
    credits_spent: z.number(),
    credits_returned: z.number(),
    credits_used: z.number(),
  }),
  failures_by_code: z.record(z.string(), z.number()),
  speed: z.object({
    finished: z.number(),
    average_seconds: z.number().nullable(),
    within_target_share: z.number().nullable(),
    target_seconds: z.number(),
  }),
  today: z.object({ global_used: z.number(), global_limit: z.number(), mode: z.enum(['live', 'simulated', 'off']) }),
});
export type Stats = z.infer<typeof statsSchema>;

export const accountSchema = z.object({
  mode: z.enum(['live', 'simulated', 'off']),
  connected: z.boolean(),
  credits: z.number().nullable(),
  scope: z.string().nullable(),
});
export type ClothsyAccount = z.infer<typeof accountSchema>;
