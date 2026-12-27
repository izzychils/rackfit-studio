import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { OrderList } from '@/features/orders/OrderList';

export const metadata: Metadata = { title: 'Your orders', robots: { index: false } };

export default function Page() {
  return (
    <>
      <PageHero title="Your orders" />
      <Section close>
        <OrderList />
      </Section>
    </>
  );
}
