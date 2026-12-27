/** Every address of the RackFit API starts with this, on its own server and through this site. */
export const API = '/api/v1';

/** Where the shop's API runs. It is a public address, not a secret. */
const LIVE = 'https://api-rackfit-studio.onrender.com';

/**
 * The API this site talks to. RACKFIT_API_ORIGIN points it somewhere else, such
 * as a copy on your own computer. next.config.ts reads it while building, so set
 * it before `npm run build`, not only before `npm start`.
 */
export function apiOrigin(source: Record<string, string | undefined> = process.env): string {
  const value = source['RACKFIT_API_ORIGIN']?.trim() || LIVE;
  if (!URL.canParse(value) || !/^https?:$/.test(new URL(value).protocol)) {
    throw new Error('RACKFIT_API_ORIGIN must be a full address, such as https://api.example.com');
  }
  return new URL(value).origin;
}
