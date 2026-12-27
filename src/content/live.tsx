import { cache, type ReactNode } from 'react';
import { z } from 'zod';
import { API, apiOrigin } from '@/config/api';
import { feedSchema, pack, type Packed } from '@/domain/catalog/feed';
import { FeedProvider } from './FeedProvider';
import { applyFeed, catalog, wardrobe } from './index';

/** The API lets a copy live this long, and so do these pages. */
const FRESH_SECONDS = 60;
const PATIENCE_MS = 5000;
/** After a failure, leave the API alone for a while instead of holding up every page. */
const REST_MS = 30_000;

const replySchema = z.object({ status: z.literal('success'), data: feedSchema });
let restUntil = 0;

/** The products the API lists, or null when it does not answer or has none yet. */
const loadFeed = cache(async (): Promise<Packed[] | null> => {
  if (Date.now() < restUntil) return null;
  const ask = async () => {
    const response = await fetch(`${apiOrigin()}${API}/products`, {
      next: { revalidate: FRESH_SECONDS },
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    return replySchema.parse(await response.json()).data;
  };
  try {
    // A connection that had gone quiet fails at once, and a new one works. Do not wait twice for a slow API.
    const products = await ask().catch((error: Error) => (error.name === 'TimeoutError' ? Promise.reject(error) : ask()));
    return products.length > 0 ? pack(wardrobe, products) : null;
  } catch (error) {
    restUntil = Date.now() + REST_MS;
    console.warn(`Product list unavailable, using the built-in pieces (${(error as Error).name})`);
    return null;
  }
});

/** The catalogue as it is for sale right now. Await it before reading any product while rendering a page. */
export async function loadCatalog(): Promise<typeof catalog> {
  applyFeed(await loadFeed());
  return catalog;
}

/** Hands the same product list to every client component below it. */
export async function LiveCatalogue({ children }: { children: ReactNode }) {
  const feed = await loadFeed();
  applyFeed(feed);
  return <FeedProvider feed={feed}>{children}</FeedProvider>;
}
