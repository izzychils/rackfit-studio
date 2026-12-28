import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { ButtonLink, Card } from '@/components/ui';
import { StepArt, type Step } from '@/features/explain/StepArt';
import { SizeFinder } from '@/features/landing/size-finder/SizeFinder';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'How it works', description: 'From a spec sheet to a piece you can walk around.' };

const STEPS: readonly { art: Step; title: string; text: string }[] = [
  {
    art: 'cut',
    title: 'Cut',
    text: 'Each size starts as flat panels drawn from its spec sheet. An M bomber is 54 cm across the front because the sheet says so.',
  },
  {
    art: 'sew',
    title: 'Sew',
    text: 'Panels are joined along their seams. Rib is cut shorter than the cloth it gathers, which is why it pulls in.',
  },
  {
    art: 'drape',
    title: 'Drape',
    text: 'The cloth is dropped onto a mannequin and left to settle under gravity. It folds where there is spare cloth, and cannot pass through itself.',
  },
  {
    art: 'grow',
    title: 'Grow',
    text: 'The mannequin is made larger in the chest, waist, hip and shoulder, and the cloth follows. Where a size runs out of cloth it is shown stretched, and says so.',
  },
];

const LIMITS = [
  {
    title: 'The mannequin',
    yes: 'Shows how a cut hangs at your measurements.',
    no: 'Does not know your posture, or how you like things to feel.',
  },
  {
    title: 'The numbers',
    yes: 'Compare your body with the garment in centimetres.',
    no: 'Are only as good as the size chart. Where nobody has measured a finished piece, the advice says so.',
  },
  {
    title: 'The shoes',
    yes: 'Look your foot length up in that shoe’s own chart.',
    no: 'Do not know how wide your foot is, or how the shoe is shaped inside.',
  },
  {
    title: 'The photo',
    yes: 'Shows colour, shape and mood on you.',
    no: 'Is a flat preview, or made by AI. Neither says anything about fit.',
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        title={
          <>
            Sewn <em>before</em> it is shown
          </>
        }
        lead="Nothing here is one model stretched into five sizes. Every size is its own piece of cloth."
      />
      <Section close>
        <Reveal each="li">
          <ol className={styles.steps}>
            {STEPS.map((step) => (
              <li key={step.title}>
                <StepArt step={step.art} />
                <h2 className="display">{step.title}</h2>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </Section>
      <Section>
        <SizeFinder />
      </Section>
      <Section>
        <h2 className={`display ${styles.heading}`}>What it can and cannot tell you</h2>
        <Reveal each="[data-limit]" className={styles.limits}>
          {LIMITS.map((l) => (
            <Card key={l.title} data-limit="">
              <h3>{l.title}</h3>
              <p>{l.yes}</p>
              <p className={styles.no}>{l.no}</p>
            </Card>
          ))}
        </Reveal>
        <div className={styles.end}>
          <ButtonLink href="/studio" size="large" trailing="arrow">
            Open the studio
          </ButtonLink>
        </div>
      </Section>
    </>
  );
}
