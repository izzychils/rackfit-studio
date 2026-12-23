import type { Metadata } from 'next';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { ButtonLink } from '@/components/ui';
import { SITE } from '@/config/site';
import { LOOKS } from '@/content/outfits';
import { Closing } from '@/features/landing/closing/Closing';
import { DesignTeaser } from '@/features/landing/DesignTeaser';
import { Hero } from '@/features/landing/hero/Hero';
import { ShopWindow } from '@/features/landing/shop-window/ShopWindow';
import { SizeFinder } from '@/features/landing/size-finder/SizeFinder';
import { Steps } from '@/features/landing/steps/Steps';
import { LookCard } from '@/features/looks/LookCard';
import { loadCatalog } from '@/server/live-catalogue';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: { absolute: `${SITE.title}: try it on before you buy it` },
  description: SITE.description,
};

export default async function LandingPage() {
  const { products } = await loadCatalog();
  return (
    <>
      <Hero pieces={products.length} />
      <Section close>
        <div className={styles.head}>
          <h2 className="display">Try it on in three steps</h2>
          <p>Pick a piece once. It follows you from the rail to the mannequin to your own photo.</p>
        </div>
        <Steps />
      </Section>
      <Section id="your-size" className={styles.anchor}>
        <SizeFinder />
      </Section>
      <Section>
        <div className={styles.head}>
          <h2 className="display">Shop the rail</h2>
          <ButtonLink href="/shop" tone="secondary" trailing="arrow">
            See everything
          </ButtonLink>
        </div>
        <ShopWindow products={products} />
      </Section>
      <Section>
        <div className={styles.head}>
          <h2 className="display">Whole outfits, ready to turn round</h2>
          <ButtonLink href="/lookbook" tone="secondary" trailing="arrow">
            Open the lookbook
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
      <Section>
        <Closing />
      </Section>
    </>
  );
}
