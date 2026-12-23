'use client';

import { useState } from 'react';
import { Headline } from '@/components/motion/Headline';
import { ButtonLink, Segments } from '@/components/ui';
import { LOOKS } from '@/content/outfits';
import { LookStage } from '@/features/looks/LookStage';
import styles from './Hero.module.css';
import { WornPieces } from './WornPieces';

/** Looks worth opening with: a jacket, a skirt that moves, and colour. */
const OPENERS = ['soft-landing', 'gallery-hours', 'cold-start']
  .map((id) => LOOKS.find((l) => l.id === id))
  .filter((l) => l !== undefined);

export function Hero({ pieces }: { pieces: number }) {
  const [id, setId] = useState(OPENERS[0]!.id);
  const look = OPENERS.find((l) => l.id === id) ?? OPENERS[0]!;
  return (
    <section className={styles.hero} style={{ ['--tone' as string]: look.tone }}>
      <div className={styles.text}>
        <Headline className={styles.title}>
          Order one size, <em>not two</em>
        </Headline>
        <p className={styles.lead}>
          Try clothes on a 3D mannequin set to your measurements. Turn it round, compare two sizes, and pick the one that fits.
        </p>
        <div className={styles.actions}>
          <ButtonLink href="/studio" tone="accent" size="large" trailing="arrow">
            Open the studio
          </ButtonLink>
          <ButtonLink href="#your-size" tone="secondary" size="large">
            Find my size
          </ButtonLink>
        </div>
        <ul className={styles.facts}>
          <li>
            <b className="numeric">{pieces}</b> pieces in 3D
          </li>
          <li>
            <b>Free</b> to use, no account
          </li>
          <li>
            <b>Nothing</b> to install
          </li>
        </ul>
      </div>
      <div className={styles.show}>
        <LookStage key={look.id} look={look} priority className={styles.stage!} />
        <WornPieces look={look} />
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
