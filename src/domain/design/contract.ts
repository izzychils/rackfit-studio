import { z } from 'zod';
import { listIn, oneIn, pageOf } from '../wire.ts';

/** Tees people drew themselves, and the ones they chose to show everybody. */

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 500;

export const DESIGN_STATUSES = ['draft', 'published', 'pending', 'hidden'] as const;
export type DesignStatus = (typeof DESIGN_STATUSES)[number];

const url = z
  .string()
  .nullish()
  .transform((v) => v ?? null);

export const shownFields = {
  id: z.string(),
  title: z.string(),
  description: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
  colour_id: z.string(),
  front_url: url,
  back_url: url,
  preview_url: url,
};

export const myDesignSchema = z
  .object({
    ...shownFields,
    status: z.enum(DESIGN_STATUSES),
    hidden_reason: z.string().nullish(),
    updated_at: z.string().nullish(),
    /** Only sent for one design at a time: each side as Fabric writes it down. */
    artwork: z.unknown().optional(),
  })
  .transform((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    colorId: d.colour_id,
    front: d.front_url,
    back: d.back_url,
    preview: d.preview_url,
    status: d.status,
    hiddenReason: d.hidden_reason ?? null,
    updatedAt: d.updated_at ?? null,
    artwork: d.artwork,
  }));
export type MyDesign = z.output<typeof myDesignSchema>;
export const myDesignsSchema = listIn(myDesignSchema);
export const oneDesignSchema = oneIn('design', myDesignSchema);
/** All that saving has to answer. */
export const savedDesignSchema = oneIn('design', z.object({ id: z.string(), status: z.enum(DESIGN_STATUSES) }));

export const communityDesignSchema = z
  .object({
    ...shownFields,
    variant_id: z.string(),
    designer: z.string(),
    likes: z.number(),
    try_ons: z.number().default(0),
    liked: z.boolean().default(false),
    published_at: z.string().nullish(),
  })
  .transform((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    colorId: d.colour_id,
    front: d.front_url,
    back: d.back_url,
    preview: d.preview_url,
    /** What photo try-on knows it by. */
    variantId: d.variant_id,
    designer: d.designer,
    likes: d.likes,
    tryOns: d.try_ons,
    liked: d.liked,
  }));
export type CommunityDesign = z.output<typeof communityDesignSchema>;

export const lookbookSchema = pageOf(communityDesignSchema);
export const oneCommunitySchema = oneIn('design', communityDesignSchema);

export const likeSchema = z.object({ likes: z.number(), liked: z.boolean() }).partial();

export const REPORT_REASONS = [
  { id: 'offensive', label: 'It is offensive' },
  { id: 'copied', label: 'It copies somebody’s work' },
  { id: 'spam', label: 'It is spam' },
  { id: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['id'];
