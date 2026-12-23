import type { Metadata } from 'next';
import { TryOnLog } from '@/features/admin/try-ons/TryOnLog';

export const metadata: Metadata = { title: 'Try-ons' };

export default async function TryOnsPage({ searchParams }: PageProps<'/admin/try-ons'>) {
  const { status } = await searchParams;
  return <TryOnLog {...(typeof status === 'string' && { status })} />;
}
