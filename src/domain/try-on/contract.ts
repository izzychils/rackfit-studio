import { z } from 'zod';

/** What the browser and the server agree on. wire.ts says how it is written down in transit. */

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
export interface TryOnView {
  id: string;
  status: (typeof JOB_STATUSES)[number];
  variantId: string;
  /** Set only when ready. Served by RackFit, so access ends with the session. */
  imageUrl: string | null;
  /** True when the image came from the development stand-in, not Clothsy. */
  simulated: boolean;
  failure: { code: FailureCode; message: string; retryable: boolean } | null;
  createdAt: string;
  expiresAt: string;
}

export const photoStatusSchema = z.object({
  /** "live" is the only value that may be described as a Clothsy result. */
  mode: z.enum(['live', 'simulated', 'off']),
  remaining: z.number().int().min(0),
});
export type PhotoStatus = z.infer<typeof photoStatusSchema>;

/** Fields that accompany the photo in the multipart body, named as they are sent. */
export const tryOnFieldsSchema = z.object({
  variant_id: z.string().min(3).max(120),
  idempotency_key: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  adult: z.literal('true'),
  photo_rights: z.literal('true'),
  consent_version: z.literal(CONSENT_VERSION),
});
