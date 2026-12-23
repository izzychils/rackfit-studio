/**
 * Where the RackFit API runs, e.g. "https://api.example.com", or null when this
 * site is on its own. next.config.ts reads it while building, so set
 * RACKFIT_API_ORIGIN before `npm run build`, not only before `npm start`.
 */
export function apiOrigin(source: Record<string, string | undefined> = process.env): string | null {
  const value = source['RACKFIT_API_ORIGIN']?.trim();
  if (!value) return null;
  if (!URL.canParse(value) || !/^https?:$/.test(new URL(value).protocol)) {
    throw new Error('RACKFIT_API_ORIGIN must be a full address, such as https://api.example.com');
  }
  return new URL(value).origin;
}
