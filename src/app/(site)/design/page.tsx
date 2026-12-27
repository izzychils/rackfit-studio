import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Designer } from '@/features/designer/Designer';
import { OpenDesign } from '@/features/designer/OpenDesign';

export const metadata: Metadata = {
  title: 'Design a tee',
  description: 'Put words, stamps or a picture on a tee, watch it move, and publish it in the lookbook.',
};

export default async function DesignPage({ searchParams }: PageProps<'/design'>) {
  const { id } = await searchParams;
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
      <Section close>{typeof id === 'string' ? <OpenDesign key={id} id={id} /> : <Designer />}</Section>
    </>
  );
}
