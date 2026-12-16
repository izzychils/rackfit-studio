'use client';

import { useState } from 'react';
import { Headline } from '@/components/motion/Headline';
import { ButtonLink, Segments } from '@/components/ui';
import { LOOKS } from '@/content/outfits';
import { LookStage } from '@/features/looks/LookStage';
import styles from './Hero.module.css';

/** Looks worth opening with: a jacket, a skirt that moves, and colour. */
const OPENERS = ['soft-landing', 'gallery-hours', 'cold-start']
  .map((id) => LOOKS.find((l) => l.id === id))
  .filter((l) => l !== undefined);

export function Hero() {
  const [id, setId] = useState(OPENERS[0]!.id);
  const look = OPENERS.find((l) => l.id === id) ?? OPENERS[0]!;
  return (
    <section className={styles.hero} style={{ ['--tone' as string]: look.tone }}>
      <div className={styles.text}>
        <Headline className={styles.title}>
          Order one size, <em>not two</em>
        </Headline>
        <p className={styles.lead}>
          RackFit hangs a whole wardrobe in front of you, dresses a mannequin cut to your measurements, and puts two sizes side by
          side. The one that arrives is the one that stays.
        </p>
        <div className={styles.actions}>
          <ButtonLink href="/studio" tone="accent" size="large" trailing="arrow">
            Open the studio
          </ButtonLink>
          <ButtonLink href="/how-it-works" tone="secondary" size="large">
            How it works
          </ButtonLink>
        </div>
      </div>
      <div className={styles.show}>
        <LookStage key={look.id} look={look} priority className={styles.stage!} />
        <div className={styles.picker}>
          <Segments
            name="opening-look"
            legend="Look on the mannequin"
            options={OPENERS.map((l) => ({ value: l.id, label: l.title }))}
            value={look.id}
            onChange={setId}
          />
        </div>
      </div>
    </section>
  );
}
