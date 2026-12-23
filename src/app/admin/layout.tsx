import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { apiOrigin } from '@/config/api-origin';
import { AdminShell } from '@/features/admin/shell/AdminShell';
import { NotConnected } from '@/features/admin/shell/NotConnected';

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s | RackFit dashboard' },
  robots: { index: false, follow: false },
};

/** Read while building, like the rewrite that sends /api/v1 to the API. The two always agree. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return apiOrigin() ? <AdminShell>{children}</AdminShell> : <NotConnected />;
}
