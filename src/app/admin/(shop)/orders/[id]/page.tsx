import type { Metadata } from 'next';
import { OrderDetail } from '@/features/admin/shop/orders/OrderDetail';

export const metadata: Metadata = { title: 'Order' };

export default async function OrderDetailPage({ params }: PageProps<'/admin/orders/[id]'>) {
  const { id } = await params;
  return <OrderDetail key={id} id={decodeURIComponent(id)} />;
}
