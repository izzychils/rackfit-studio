import { z } from 'zod';
import { pageOf } from '@/domain/wire';
import { adminCall, query } from './client';

/** Photo try-ons, and what they cost. Nothing here says who a shopper was. */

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

export interface TryOnQuery {
  page: number;
  page_size: number;
  status?: string | undefined;
  variant_id?: string | undefined;
  date_from?: string | undefined;
  date_to?: string | undefined;
}

export const tryOns = {
  list: (q: TryOnQuery) => adminCall(`/try-ons${query(q)}`, {}, pageOf(tryOnSchema)),
  stats: (days: number) => adminCall(`/try-ons/stats${query({ days })}`, {}, statsSchema),
  account: () => adminCall('/clothsy/account', {}, accountSchema),
};
