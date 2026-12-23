import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Accordion } from '@/components/ui';
import { QUESTIONS } from '@/content/questions';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Help', description: 'Answers about sizes, photos, accounts and the 3D view.' };

export default function HelpPage() {
  return (
    <>
      <PageHero
        title={
          <>
            Questions, <em>answered</em>
          </>
        }
      />
      <Section close className={styles.groups}>
        {QUESTIONS.map((g) => (
          <div key={g.title} className={styles.group}>
            <h2>{g.title}</h2>
            <Accordion name={g.title} items={g.items} />
          </div>
        ))}
      </Section>
    </>
  );
}
