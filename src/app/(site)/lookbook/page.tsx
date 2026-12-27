import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { LOOKS } from '@/content/outfits';
import { CommunityWall } from '@/features/designs/CommunityWall';
import { LookCard } from '@/features/looks/LookCard';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Lookbook',
  description: 'Six outfits put together from the rail, and tees drawn by people here.',
};

export default function LookbookPage() {
  return (
    <>
      <PageHero
        title={
          <>
            Six ways to <em>wear it</em>
          </>
        }
        lead="Whole outfits, dressed on a mannequin. Open one to walk around it and see every piece."
      />
      <Section close>
        <Reveal each="article" className={styles.grid}>
          {LOOKS.map((look) => (
            <LookCard key={look.id} look={look} heading="h2" />
          ))}
        </Reveal>
      </Section>
      <Section>
        <CommunityWall />
      </Section>
    </>
  );
}
