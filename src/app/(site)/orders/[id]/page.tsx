import type { Metadata } from 'next';
import { Section } from '@/components/layout/Section';
import { OrderPage } from '@/features/orders/OrderPage';

export const metadata: Metadata = { title: 'Your order', robots: { index: false } };

export default async function Page({ params }: PageProps<'/orders/[id]'>) {
  const { id } = await params;
  return (
    <Section close>
      <OrderPage key={id} id={id} />
    </Section>
  );
}
