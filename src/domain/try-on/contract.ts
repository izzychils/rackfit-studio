import { z } from 'zod';

/** The HTTP contract shared by the route handlers and the browser client. */

export const CONSENT_VERSION = '2026-12-15';
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MIN_PHOTO_EDGE = 320;
export const MAX_PHOTO_EDGE = 1600;

export const FAILURE_CODES = [
  'INVALID_REQUEST',
  'CONSENT_REQUIRED',
  'UNSUPPORTED_IMAGE',
  'IMAGE_TOO_LARGE',
  'IMAGE_TOO_SMALL',
  'PHOTO_REJECTED',
  'GARMENT_REJECTED',
  'PRODUCT_UNAVAILABLE',
  'SESSION_REQUIRED',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'QUOTA_REACHED',
  'PROVIDER_NOT_CONFIGURED',
  'PROVIDER_OUT_OF_CREDITS',
  'PROVIDER_UNAVAILABLE',
  'GENERATION_FAILED',
  'TIMED_OUT',
  'EXPIRED',
  'INTERNAL',
] as const;
export const failureCodeSchema = z.enum(FAILURE_CODES);
export type FailureCode = z.infer<typeof failureCodeSchema>;

export const JOB_STATUSES = ['pending', 'ready', 'failed', 'expired'] as const;

/** What the browser is allowed to know about a job. No provider ids or URLs. */
export const tryOnViewSchema = z.object({
  id: z.string(),
  status: z.enum(JOB_STATUSES),
  variantId: z.string(),
  /** Set only when ready. Served by RackFit, so access ends with the session. */
  imageUrl: z.string().nullable(),
  /** True when the image came from the development stand-in, not Clothsy. */
  simulated: z.boolean(),
  failure: z.object({ code: failureCodeSchema, message: z.string(), retryable: z.boolean() }).nullable(),
  createdAt: z.string(),
  expiresAt: z.string(),
});
export type TryOnView = z.infer<typeof tryOnViewSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: failureCodeSchema,
    message: z.string(),
    retryable: z.boolean(),
    retryAfterSeconds: z.number().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export const photoStatusSchema = z.object({
  /** "live" is the only value that may be described as a Clothsy result. */
  mode: z.enum(['live', 'simulated', 'off']),
  remaining: z.number().int().min(0),
});
export type PhotoStatus = z.infer<typeof photoStatusSchema>;

/** Fields that accompany the photo in the multipart body. */
export const tryOnFieldsSchema = z.object({
  variantId: z.string().min(3).max(120),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  adult: z.literal('true'),
  photoRights: z.literal('true'),
  consentVersion: z.literal(CONSENT_VERSION),
});
