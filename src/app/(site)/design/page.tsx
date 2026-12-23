import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Designer } from '@/features/designer/Designer';

export const metadata: Metadata = {
  title: 'Design a tee',
  description: 'Put words, stamps or a picture on a tee and watch it move.',
};

export default function DesignPage() {
  return (
    <>
      <PageHero
        title={
          <>
            Make it <em>yours</em>
          </>
        }
        lead="Draw on the flat shirt and watch it print on the moving one. Start from an example, or from nothing."
      />
      <Section close>
        <Designer />
      </Section>
    </>
  );
}
