import type { Metadata } from 'next';
import Image from 'next/image';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { ButtonLink } from '@/components/ui';
import { LOOKS } from '@/content/outfits';
import { anySamplePrice } from '@/domain/catalog/price';
import { sourceOf } from '@/domain/fit/trust';
import { lookStill } from '@/features/looks/wear';
import { loadCatalog } from '@/content/live';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'About', description: 'Why RackFit exists and what it is made of.' };

export default async function AboutPage() {
  const catalog = await loadCatalog();
  const sizes = catalog.products.reduce((n, p) => n + p.asset.fittedSizeIds.length * 2, 0);
  return (
    <>
      <PageHero
        title={
          <>
            A shop floor <em>with the numbers on</em>
          </>
        }
        lead="Buying clothes online means guessing twice: will I like it, and which size. RackFit is a studio for answering both before anything is posted."
      />
      <Section close className={styles.split}>
        <div className={styles.picture} style={{ background: LOOKS[5]!.tone }}>
          <Image src={lookStill(LOOKS[5]!)} alt={LOOKS[5]!.note} width={720} height={1080} />
        </div>
        <div className={styles.text}>
          <h2 className="display">Made here, not bought in</h2>
          <p>
            Every jacket, shoe and hat was modelled for this site from its own measurements. The mannequins start from an open,
            public-domain human form and are reshaped until a tape measure around the chest, waist and hip reads exactly what the
            label says.
          </p>
          <p>
            That is why an XXL here is not a bigger picture of an M. It has more cloth in it, the extra cloth falls somewhere, and
            you can see where.
          </p>
          <dl>
            <div>
              <dt>Pieces on the rail</dt>
              <dd className="numeric">{catalog.products.length}</dd>
            </div>
            <div>
              <dt>Sizes draped on a body</dt>
              <dd className="numeric">{sizes}</dd>
            </div>
            <div>
              <dt>Outfits in the lookbook</dt>
              <dd className="numeric">{LOOKS.length}</dd>
            </div>
          </dl>
          <p className={styles.note}>
            RackFit Studio was built for HackTheFashion Global ’26.{' '}
            {anySamplePrice(catalog.products)
              ? 'Prices and measurements are samples, and nothing is for sale yet.'
              : catalog.products.some((p) => sourceOf(p) !== 'measured') &&
                'Some measurements are what a piece was drawn to, not what a tape measure said. The advice says which.'}
          </p>
          <ButtonLink href="/how-it-works" tone="secondary" trailing="arrow">
            How the clothes are made
          </ButtonLink>
        </div>
      </Section>
    </>
  );
}
