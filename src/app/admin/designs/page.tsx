import type { Metadata } from 'next';
import { DesignReview } from '@/features/admin/designs/DesignReview';

export const metadata: Metadata = { title: 'Designs' };

export default function Page() {
  return <DesignReview />;
}
