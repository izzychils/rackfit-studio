import type { Metadata } from 'next';
import { AuditLog } from '@/features/admin/shop/audit/AuditLog';

export const metadata: Metadata = { title: 'Audit' };

export default function AuditLogPage() {
  return <AuditLog />;
}
