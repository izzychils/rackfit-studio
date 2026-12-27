import type { Metadata } from 'next';
import { Section } from '@/components/layout/Section';
import { CommunityTee } from '@/features/designs/CommunityTee';

export const metadata: Metadata = { title: 'A design from the lookbook' };

export default async function Page({ params }: PageProps<'/lookbook/community/[id]'>) {
  const { id } = await params;
  return (
    <Section close>
      <CommunityTee key={id} id={id} />
    </Section>
  );
}
