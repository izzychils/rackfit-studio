import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { MyDesigns } from '@/features/designs/MyDesigns';

export const metadata: Metadata = { title: 'Your designs', robots: { index: false } };

export default function Page() {
  return (
    <>
      <PageHero title="Your designs" />
      <Section close>
        <MyDesigns />
      </Section>
    </>
  );
}
