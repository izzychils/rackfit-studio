import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Section } from '@/components/layout/Section';
import { LOOKS } from '@/content/outfits';
import { LookDetail } from '@/features/looks/LookDetail';

export const generateStaticParams = () => LOOKS.map(({ id }) => ({ id }));
const find = (id: string) => LOOKS.find((l) => l.id === id);

export async function generateMetadata({ params }: PageProps<'/lookbook/[id]'>): Promise<Metadata> {
  const look = find((await params).id);
  return look ? { title: look.title, description: look.note } : {};
}

export default async function LookPage({ params }: PageProps<'/lookbook/[id]'>) {
  const look = find((await params).id);
  if (!look) notFound();
  return (
    <Section close>
      <LookDetail look={look} />
    </Section>
  );
}
