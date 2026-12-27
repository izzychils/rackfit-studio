import type { Metadata } from 'next';
import { Section } from '@/components/layout/Section';
import { OrderPage } from '@/features/orders/OrderPage';

// The address is the key to the order, so it must not travel to other sites or into a search engine.
export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false }, referrer: 'same-origin' };

export default async function Page({ params }: PageProps<'/orders/[token]'>) {
  const { token } = await params;
  return (
    <Section>
      <OrderPage key={token} token={token} />
    </Section>
  );
}
