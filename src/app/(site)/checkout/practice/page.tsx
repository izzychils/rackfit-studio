import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { PracticePay } from '@/features/checkout/PracticePay';

export const metadata: Metadata = { title: 'Practice payment', robots: { index: false }, referrer: 'same-origin' };

export default function Page() {
  return (
    <>
      <PageHero title="Practice paying" />
      <Section close>
        <Suspense>
          <PracticePay />
        </Suspense>
      </Section>
    </>
  );
}
