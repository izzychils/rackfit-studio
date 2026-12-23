import { z } from 'zod';
import { failureCodeSchema, JOB_STATUSES, type TryOnView } from './contract.ts';
import type { TryOnError } from './failures.ts';

/**
 * How try-ons travel over HTTP. The Python API and the routes built into this
 * site speak the same version, so either can answer the browser. Names here are
 * snake_case because the API's are. Nothing outside this file sees them.
 */
export const API = '/api/v1';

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

export const toWire = (view: TryOnView): z.input<typeof tryOnWireSchema> => ({
  id: view.id,
  status: view.status,
  variant_id: view.variantId,
  image_url: view.imageUrl,
  simulated: view.simulated,
  failure: view.failure,
  created_at: view.createdAt,
  expires_at: view.expiresAt,
});

export const successEnvelope = <T>(statusCode: number, message: string, data: T) => ({
  status: 'success' as const,
  status_code: statusCode,
  message,
  data,
});

export const failureEnvelope = (failure: TryOnError) => ({
  status: 'failure' as const,
  status_code: failure.status,
  message: failure.message,
  data: {
    code: failure.code,
    retryable: failure.retryable,
    ...(failure.retryAfterSeconds !== undefined && { retry_after_seconds: failure.retryAfterSeconds }),
  },
});
