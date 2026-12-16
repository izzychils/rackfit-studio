import type { FailureCode } from './contract.ts';

interface FailureInfo {
  /** Says what happened and what to do next. Shown to shoppers as written. */
  message: string;
  /** Whether trying the same thing again could work. */
  retryable: boolean;
  status: number;
}

export const FAILURES: Record<FailureCode, FailureInfo> = {
  INVALID_REQUEST: { message: 'That request was incomplete. Choose your photo again.', retryable: false, status: 400 },
  CONSENT_REQUIRED: {
    message: 'Confirm you are an adult and have the right to use this photo before sending it.',
    retryable: false,
    status: 403,
  },
  UNSUPPORTED_IMAGE: { message: 'That file could not be read as a photo. Use a JPEG or PNG.', retryable: false, status: 415 },
  IMAGE_TOO_LARGE: { message: 'That photo is over 4 MB. Choose a smaller one.', retryable: false, status: 413 },
  IMAGE_TOO_SMALL: {
    message: 'That photo is too small to work with. Use one at least 320 pixels wide.',
    retryable: false,
    status: 422,
  },
  PHOTO_REJECTED: {
    message: 'The photo was not accepted. Use a clear, well-lit photo of one adult facing the camera.',
    retryable: false,
    status: 422,
  },
  GARMENT_REJECTED: { message: 'This garment image was not accepted. Try another piece.', retryable: false, status: 422 },
  PRODUCT_UNAVAILABLE: { message: 'Photo try-on is not offered for this piece.', retryable: false, status: 422 },
  SESSION_REQUIRED: { message: 'Your session ended. Reload the page to start again.', retryable: false, status: 401 },
  FORBIDDEN: { message: 'That request came from somewhere else and was blocked.', retryable: false, status: 403 },
  NOT_FOUND: { message: 'That try-on is no longer here.', retryable: false, status: 404 },
  RATE_LIMITED: { message: 'Too many try-ons at once. Wait a moment and try again.', retryable: true, status: 429 },
  QUOTA_REACHED: {
    message: 'You have used all the photo try-ons for today. The avatar still works.',
    retryable: false,
    status: 429,
  },
  PROVIDER_NOT_CONFIGURED: {
    message: 'Photo try-on is not connected on this site yet. Use the avatar to compare sizes.',
    retryable: false,
    status: 503,
  },
  PROVIDER_OUT_OF_CREDITS: {
    message: 'Photo try-on has run out of credits. Use the avatar to compare sizes.',
    retryable: false,
    status: 503,
  },
  PROVIDER_UNAVAILABLE: { message: 'The try-on service did not answer. Try again in a moment.', retryable: true, status: 502 },
  GENERATION_FAILED: {
    message: 'The try-on did not finish, and it did not count against your limit. Try again, or use a different photo.',
    retryable: true,
    status: 502,
  },
  TIMED_OUT: {
    message: 'The try-on took too long, so we stopped waiting. Try again, or compare sizes on the avatar.',
    retryable: true,
    status: 504,
  },
  EXPIRED: { message: 'This result has expired. Run it again to see it.', retryable: true, status: 410 },
  INTERNAL: { message: 'Something went wrong on our side. Try again in a moment.', retryable: true, status: 500 },
};

export class TryOnError extends Error {
  readonly code: FailureCode;
  readonly retryAfterSeconds: number | undefined;

  constructor(code: FailureCode, options: { cause?: unknown; retryAfterSeconds?: number } = {}) {
    super(FAILURES[code].message, { cause: options.cause });
    this.name = 'TryOnError';
    this.code = code;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }

  get retryable(): boolean {
    return FAILURES[this.code].retryable;
  }

  get status(): number {
    return FAILURES[this.code].status;
  }
}
