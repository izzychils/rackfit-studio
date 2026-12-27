import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { LiveCatalogue } from '@/content/live';

/** Pages are made again after a minute, with the products as they are by then. */
export const revalidate = 60;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <LiveCatalogue>
      <SiteHeader />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </LiveCatalogue>
  );
}
