import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { LiveCatalogue } from '@/server/live-catalogue';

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
