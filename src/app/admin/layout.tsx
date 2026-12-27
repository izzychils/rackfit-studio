import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminShell } from '@/features/admin/shell/AdminShell';

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s | RackFit dashboard' },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
