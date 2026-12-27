import type { Metadata } from 'next';
import { Overview } from '@/features/admin/overview/Overview';

export const metadata: Metadata = { title: 'Overview' };

export default function Page() {
  return <Overview />;
}
