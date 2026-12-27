import 'server-only';
import { unstable_cache } from 'next/cache';
import { cache, type ReactNode } from 'react';
import { z } from 'zod';
import { apiOrigin } from '@/config/api-origin';
import { applyFeed, catalog, wardrobe } from '@/content';
import { FeedProvider } from '@/content/FeedProvider';
import { feedSchema, withSamplePrices, type FeedProduct } from '@/domain/catalog/feed';
import { API } from '@/domain/try-on/wire';
import { consoleLogger as log } from './log';
import { listFeed, takeFromApi, untouchedFeed } from './shop/catalogue';
import { getShop, isBuilding, SHOP_TAG } from './shop/open';

export const CATALOGUE_TAG = 'catalogue';
/** The dashboard clears the tag after every change. This catches everything else. */
const FRESH_SECONDS = 60;
const PATIENCE_MS = 4000;
/** After a failure, leave the API alone for a while instead of holding up every page. */
const REST_MS = 30_000;

const replySchema = z.object({ status: z.literal('success'), data: feedSchema });
let restUntil = 0;

/** What the shop's own records say, or null while they still match the pieces this site was made with. */
const readShop = unstable_cache(
  async (): Promise<FeedProduct[] | null> => {
    if (isBuilding()) return null;
    try {
      const feed = await listFeed(await getShop(), wardrobe);
      return JSON.stringify(feed) === JSON.stringify(untouchedFeed(wardrobe)) ? null : feed;
    } catch (error) {
      log.warn('shop records unavailable, using the built-in pieces', { name: (error as Error).name });
      return null;
    }
  },
  ['shop-feed'],
  { revalidate: FRESH_SECONDS, tags: [SHOP_TAG] },
);

let copied: string | null = null;
/** A cart is priced from the shop's records, so they have to say what the page says. */
async function copyToShop(feed: readonly FeedProduct[]): Promise<void> {
  const key = JSON.stringify(feed);
  if (isBuilding() || key === copied) return;
  try {
    await takeFromApi(await getShop(), wardrobe, feed);
    copied = key;
  } catch (error) {
    log.warn('could not copy the product list into the shop', { name: (error as Error).name, reason: (error as Error).message });
  }
}

/** The API's product list once it holds any of our pieces, and the shop's own until then. */
const loadFeed = cache(async (): Promise<FeedProduct[] | null> => {
  const answer = await askApi();
  if (!answer || answer.length === 0) return readShop();
  const feed = withSamplePrices(wardrobe, answer);
  await copyToShop(feed);
  if (feed.some((p) => wardrobe.find(p.id))) return feed;
  const own = (await readShop()) ?? untouchedFeed(wardrobe);
  return [...own.filter((p) => !feed.some((f) => f.id === p.id)), ...feed];
});

/** The products the API lists, or null when there is no API or it does not answer. */
const askApi = cache(async (): Promise<FeedProduct[] | null> => {
  const origin = apiOrigin();
  if (!origin || Date.now() < restUntil) return null;
  const ask = async () => {
    const response = await fetch(`${origin}${API}/products`, {
      next: { revalidate: FRESH_SECONDS, tags: [CATALOGUE_TAG] },
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    return replySchema.parse(await response.json()).data;
  };
  try {
    // A connection that had gone quiet fails at once, and a new one works. Do not wait twice for a slow API.
    return await ask().catch((error: Error) => (error.name === 'TimeoutError' ? Promise.reject(error) : ask()));
  } catch (error) {
    restUntil = Date.now() + REST_MS;
    log.warn('product list unavailable, using the built-in pieces', { name: (error as Error).name });
    return null;
  }
});

/** The catalogue as it is for sale right now. Await it before reading any product on the server. */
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
