import type { Metadata } from 'next';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { ButtonLink } from '@/components/ui';
import { SITE } from '@/config/site';
import { LOOKS } from '@/content/outfits';
import { DesignTeaser } from '@/features/landing/DesignTeaser';
import { FitDemo } from '@/features/landing/FitDemo';
import { Hero } from '@/features/landing/Hero';
import { Rooms } from '@/features/landing/Rooms';
import { StillsRow } from '@/features/landing/StillsRow';
import { LookCard } from '@/features/looks/LookCard';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: { absolute: `${SITE.title}: try it on before you buy it` },
  description: SITE.description,
};

export default function LandingPage() {
  return (
    <>
      <Hero />
      <StillsRow />
      <Section>
        <div className={styles.head}>
          <h2 className="display">Three rooms, one wardrobe</h2>
          <p>Pick a piece once. It follows you from the rail to the mannequin to your own photo.</p>
        </div>
        <Rooms />
      </Section>
      <Section>
        <FitDemo />
      </Section>
      <Section>
        <div className={styles.head}>
          <h2 className="display">Styled on the mannequin</h2>
          <ButtonLink href="/lookbook" tone="secondary" trailing="arrow">
            Whole lookbook
          </ButtonLink>
        </div>
        <Reveal each="article" className={styles.looks}>
          {LOOKS.slice(0, 4).map((look) => (
            <LookCard key={look.id} look={look} />
          ))}
        </Reveal>
      </Section>
      <Section>
        <DesignTeaser />
      </Section>
      <Section className={styles.close}>
        <h2 className="display">
          Your size is <em>in there</em> somewhere
        </h2>
        <p>No account needed. Nothing to install.</p>
        <ButtonLink href="/studio" size="large" trailing="arrow">
          Open the studio
        </ButtonLink>
      </Section>
    </>
  );
}
