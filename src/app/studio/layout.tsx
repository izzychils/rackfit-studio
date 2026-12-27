import type { ReactNode } from 'react';
import { LiveCatalogue } from '@/content/live';

/** Pages are made again after a minute, with the products as they are by then. */
export const revalidate = 60;

export default function StudioLayout({ children }: { children: ReactNode }) {
  return <LiveCatalogue>{children}</LiveCatalogue>;
}
