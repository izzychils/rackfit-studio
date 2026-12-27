import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { apiOrigin } from '@/config/api-origin';
import { AdminShell } from '@/features/admin/service/shell/AdminShell';
import { NotConnected } from '@/features/admin/service/shell/NotConnected';

export const metadata: Metadata = { title: { default: 'Photo try-on', template: '%s | RackFit photo try-on' } };

/** Read while building, like the rewrite that sends /api/v1 to the API. The two always agree. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return apiOrigin() ? <AdminShell>{children}</AdminShell> : <NotConnected />;
}
