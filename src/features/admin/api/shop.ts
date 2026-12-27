import { z } from 'zod';
import { DESIGN_STATUSES, shownFields } from '@/domain/design/contract';
import { pageOf } from '@/domain/wire';
import { adminCall, id, ignored, json, query } from './client';

/** The shop's settings, its customers, and what they draw. */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? null);

const settingsSchema = z
  .object({
    delivery_fee: z.number().nullable(),
    designs_need_approval: z.boolean(),
    design_report_limit: z.number(),
    connected: z.record(z.string(), z.boolean()).default({}),
  })
  .transform((s) => ({
    /** Null until somebody sets it, and nobody can check out before that. */
    deliveryFee: s.delivery_fee,
    designsNeedApproval: s.designs_need_approval,
    reportLimit: s.design_report_limit,
    connected: s.connected,
  }));
export type ShopSettings = z.output<typeof settingsSchema>;

export const settings = {
  read: () => adminCall('/settings', {}, settingsSchema),
  change: (body: { delivery_fee?: number; designs_need_approval?: boolean; design_report_limit?: number }) =>
    adminCall('/settings', json('PATCH', body), ignored),
};

const customerSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    phone: text,
    paid_orders: z.number().default(0),
    total_spent: z.number().default(0),
    created_at: text,
  })
  .transform((c) => ({
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    orders: c.paid_orders,
    spent: c.total_spent,
    since: c.created_at,
  }));
export type Customer = z.output<typeof customerSchema>;

export const customers = {
  list: (q: { page: number; search?: string }) => adminCall(`/customers${query(q)}`, {}, pageOf(customerSchema)),
};

/** The designer may be a name, or somebody with a name and an email. */
const designerSchema = z
  .union([
    z.string(),
    z.object({ name: text, display_name: text, email: text }).transform((d) => d.name ?? d.display_name ?? d.email),
  ])
  .nullish()
  .transform((v) => v ?? 'Somebody');

const reviewSchema = z
  .object({
    ...shownFields,
    status: z.enum(DESIGN_STATUSES),
    hidden_reason: text,
    designer: designerSchema,
    reports: z.array(z.object({ reason: z.string(), note: text })).default([]),
    open_reports: z.number().default(0),
  })
  .transform((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    colorId: d.colour_id,
    preview: d.preview_url,
    front: d.front_url,
    back: d.back_url,
    status: d.status,
    hiddenReason: d.hidden_reason,
    designer: d.designer,
    reports: d.reports,
    openReports: d.open_reports,
  }));
export type DesignToReview = z.output<typeof reviewSchema>;

export interface DesignQuery {
  page: number;
  reported?: true | undefined;
  status?: 'pending' | 'published' | 'hidden' | undefined;
}

export const designs = {
  list: (q: DesignQuery) => adminCall(`/designs${query(q)}`, {}, pageOf(reviewSchema)),
  review: (design: string, body: { action: 'publish' } | { action: 'hide'; reason: string }) =>
    adminCall(`/designs/${id(design)}/review`, json('POST', body), ignored),
};
