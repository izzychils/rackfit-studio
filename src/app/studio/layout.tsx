import type { ReactNode } from 'react';
import { LiveCatalogue } from '@/server/live-catalogue';

export default function StudioLayout({ children }: { children: ReactNode }) {
  return <LiveCatalogue>{children}</LiveCatalogue>;
}
