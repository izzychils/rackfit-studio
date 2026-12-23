'use client';

import type { ReactNode } from 'react';
import type { FeedProduct } from '@/domain/catalog/feed';
import { applyFeed } from './index';

/**
 * Brings the server's product list to the browser. It is put in place while
 * rendering, before anything below reads the catalogue, so the first paint in
 * the browser matches what the server sent.
 */
export function FeedProvider({ feed, children }: { feed: FeedProduct[] | null; children: ReactNode }) {
  applyFeed(feed);
  return children;
}
