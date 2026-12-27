import type { Metadata } from 'next';
import { StaffList } from '@/features/admin/shop/staff/StaffList';

export const metadata: Metadata = { title: 'Staff' };

export default function StaffListPage() {
  return <StaffList />;
}
