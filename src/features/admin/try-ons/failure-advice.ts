import type { FailureCode } from '@/domain/try-on/contract';

/** What each failure means for the shop. Shoppers see different words, from the API. */
const ADVICE: Record<FailureCode, readonly [title: string, advice: string]> = {
  GENERATION_FAILED: [
    'Did not finish',
    'Clothsy started but could not make a picture. Usually the photo. The try is given back.',
  ],
  TIMED_OUT: ['Took too long', 'Clothsy may still have charged for these. If it keeps up, check Clothsy’s status.'],
  GARMENT_REJECTED: ['Garment picture refused', 'Find the piece in the try-on log and upload a clearer picture of it.'],
  PHOTO_REJECTED: ['Shopper’s photo refused', 'Nothing to fix here. The shopper is told what makes a good photo.'],
  PROVIDER_NOT_CONFIGURED: ['Clothsy key problem', 'The key on the API server is missing or wrong.'],
  PROVIDER_OUT_OF_CREDITS: ['Out of credits', 'Top up the Clothsy account. The camera stays hidden until then.'],
  PROVIDER_UNAVAILABLE: ['Clothsy did not answer', 'Usually passes by itself.'],
  EXPIRED: ['Expired', 'Results are kept for 23 hours.'],
  RATE_LIMITED: ['Too many at once', 'The shopper was asked to wait a moment.'],
  QUOTA_REACHED: ['Daily limit reached', 'The limit is set on the API server.'],
  PRODUCT_UNAVAILABLE: ['Piece not available', 'It was hidden, sold out, or has no garment picture.'],
  UNSUPPORTED_IMAGE: ['Not a photo', 'The file could not be read.'],
  IMAGE_TOO_LARGE: ['Photo too large', 'It was over the size limit.'],
  IMAGE_TOO_SMALL: ['Photo too small', 'It was under 320 pixels wide.'],
  INVALID_REQUEST: ['Incomplete request', 'If there are many, the shop and the API may be out of step.'],
  CONSENT_REQUIRED: ['Consent missing', 'The boxes were not ticked, or the consent text has a new version.'],
  SESSION_REQUIRED: ['Session ended', 'The shopper needed to reload the page.'],
  FORBIDDEN: ['Blocked', 'The request came from an address that is not in PUBLIC_ORIGINS.'],
  NOT_FOUND: ['Not found', 'The try-on was cleared.'],
  INTERNAL: ['Fault in the API', 'Look at the API server’s log.'],
};

export function adviceFor(code: string): { title: string; advice: string } {
  const known = ADVICE[code as FailureCode] as (typeof ADVICE)[FailureCode] | undefined;
  return known ? { title: known[0], advice: known[1] } : { title: code.toLowerCase().replaceAll('_', ' '), advice: '' };
}
