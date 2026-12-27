import { z } from 'zod';
import { failureCodeSchema, JOB_STATUSES, type TryOnView } from './contract.ts';

/** How try-ons travel over HTTP. Names here are snake_case because the API's are. Nothing outside this file sees them. */
export const tryOnWireSchema = z
  .object({
    id: z.string(),
    status: z.enum(JOB_STATUSES),
    variant_id: z.string(),
    /** A path on this site. The API never hands out an address of its own. */
    image_url: z.string().startsWith('/').nullable(),
    simulated: z.boolean(),
    failure: z.object({ code: failureCodeSchema, message: z.string(), retryable: z.boolean() }).nullable(),
    created_at: z.string(),
    expires_at: z.string(),
  })
  .transform((job): TryOnView => ({
    id: job.id,
    status: job.status,
    variantId: job.variant_id,
    imageUrl: job.image_url,
    simulated: job.simulated,
    failure: job.failure,
    createdAt: job.created_at,
    expiresAt: job.expires_at,
  }));
