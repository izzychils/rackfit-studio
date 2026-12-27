import type { FailureCode } from './contract.ts';

/** The API sends the same words. These are for what goes wrong before it is asked. */
interface FailureInfo {
  /** Says what happened and what to do next. Shown to shoppers as written. */
  message: string;
  /** Whether trying the same thing again could work. */
  retryable: boolean;
}

export const FAILURES: Record<FailureCode, FailureInfo> = {
  INVALID_REQUEST: { message: 'That request was incomplete. Choose your photo again.', retryable: false },
  CONSENT_REQUIRED: {
    message: 'Confirm you are an adult and have the right to use this photo before sending it.',
    retryable: false,
  },
  UNSUPPORTED_IMAGE: { message: 'That file could not be read as a photo. Use a JPEG or PNG.', retryable: false },
  IMAGE_TOO_LARGE: { message: 'That photo is over 4 MB. Choose a smaller one.', retryable: false },
  IMAGE_TOO_SMALL: {
    message: 'That photo is too small to work with. Use one at least 320 pixels wide.',
    retryable: false,
  },
  PHOTO_REJECTED: {
    message: 'The photo was not accepted. Use a clear, well-lit photo of one adult facing the camera.',
    retryable: false,
  },
  GARMENT_REJECTED: { message: 'This garment image was not accepted. Try another piece.', retryable: false },
  PRODUCT_UNAVAILABLE: { message: 'Photo try-on is not offered for this piece.', retryable: false },
  SESSION_REQUIRED: { message: 'Sign in to try pieces on your photo.', retryable: false },
  FORBIDDEN: { message: 'That request came from somewhere else and was blocked.', retryable: false },
  NOT_FOUND: { message: 'That try-on is no longer here.', retryable: false },
  RATE_LIMITED: { message: 'Too many try-ons at once. Wait a moment and try again.', retryable: true },
  QUOTA_REACHED: {
    message: 'You have used all the photo try-ons for today. The avatar still works.',
    retryable: false,
  },
  PROVIDER_NOT_CONFIGURED: {
    message: 'Photo try-on is not connected on this site yet. Use the avatar to compare sizes.',
    retryable: false,
  },
  PROVIDER_OUT_OF_CREDITS: {
    message: 'Photo try-on has run out of credits. Use the avatar to compare sizes.',
    retryable: false,
  },
  PROVIDER_UNAVAILABLE: { message: 'The try-on service did not answer. Try again in a moment.', retryable: true },
  GENERATION_FAILED: {
    message: 'The try-on did not finish, and it did not count against your limit. Try again, or use a different photo.',
    retryable: true,
  },
  TIMED_OUT: {
    message: 'The try-on took too long, so we stopped waiting. Try again, or compare sizes on the avatar.',
    retryable: true,
  },
  EXPIRED: { message: 'This result has expired. Run it again to see it.', retryable: true },
  INTERNAL: { message: 'Something went wrong on our side. Try again in a moment.', retryable: true },
};
