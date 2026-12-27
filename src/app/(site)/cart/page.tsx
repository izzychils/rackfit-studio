import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { CartPage } from '@/features/cart/CartPage';

export const metadata: Metadata = { title: 'Cart', robots: { index: false } };

export default function Page() {
  return (
    <>
      <PageHero title="Your cart" />
      <Section close>
        <CartPage />
      </Section>
    </>
  );
}
