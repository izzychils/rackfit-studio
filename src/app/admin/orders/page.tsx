import type { Metadata } from 'next';
import { OrderBook } from '@/features/admin/orders/OrderBook';

export const metadata: Metadata = { title: 'Orders' };

export default async function Page({ searchParams }: PageProps<'/admin/orders'>) {
  const { view } = await searchParams;
  return <OrderBook view={typeof view === 'string' ? view : undefined} />;
}
