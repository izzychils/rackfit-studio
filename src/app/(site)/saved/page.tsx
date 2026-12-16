import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { SavedList } from '@/features/saved/SavedList';

export const metadata: Metadata = { title: 'Saved' };

export default function SavedPage() {
  return (
    <>
      <PageHero title="Saved for later" />
      <Section close>
        <SavedList />
      </Section>
    </>
  );
}
