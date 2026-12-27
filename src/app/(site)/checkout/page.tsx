import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { CheckoutPage } from '@/features/checkout/CheckoutPage';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default function Page() {
  return (
    <>
      <PageHero title="Nearly yours" />
      <Section close>
        <CheckoutPage />
      </Section>
    </>
  );
}
