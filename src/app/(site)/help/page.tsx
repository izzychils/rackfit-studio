import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Accordion } from '@/components/ui';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Help', description: 'Answers about sizes, photos, accounts and the 3D view.' };

const GROUPS = [
  {
    title: 'Sizes',
    items: [
      {
        title: 'Which size should I pick?',
        body: (
          <p>
            Open a piece in the <Link href="/studio">studio</Link>, choose “Compare sizes on a body”, and type your own
            measurements. If the piece has enough information, the fit report names a size and shows why.
          </p>
        ),
      },
      {
        title: 'Why does a size say “preview unavailable”?',
        body: (
          <p>
            That size cannot go around the body you set. We show nothing instead of stretching a picture that would not be true.
            Try a larger size.
          </p>
        ),
      },
      {
        title: 'Are the measurements exact?',
        body: <p>They are exact for the 3D piece. They are sample specifications, so a finished garment may differ a little.</p>,
      },
    ],
  },
  {
    title: 'Photos and privacy',
    items: [
      {
        title: 'What happens to my photo?',
        body: (
          <p>
            It is sent only when you tick both boxes and press send. RackFit does not keep it. The full story is on the{' '}
            <Link href="/privacy">privacy page</Link>.
          </p>
        ),
      },
      {
        title: 'Does the photo show how it will fit?',
        body: <p>No. It is an AI picture of colour and shape. Use the mannequin and the fit report for size.</p>,
      },
      {
        title: 'Where do pictures go when I design a tee?',
        body: <p>Nowhere. They are read in this browser tab and are gone when you close it, unless you download your artwork.</p>,
      },
    ],
  },
  {
    title: 'Accounts and the 3D view',
    items: [
      {
        title: 'Do I need an account?',
        body: (
          <p>
            No. Everything works without one. Accounts are a demo for now: any email and password will do, and nothing is checked.
          </p>
        ),
      },
      {
        title: 'The 3D view is slow, or missing',
        body: (
          <p>
            RackFit switches to a list when a device struggles. You can switch yourself with “List view” in the studio. Everything
            except the moving cloth is there.
          </p>
        ),
      },
      {
        title: 'Can I stop the movement?',
        body: <p>Yes. Turn on “reduce motion” in your device settings. The wind stops, and pieces change without animation.</p>,
      },
    ],
  },
];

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
        {GROUPS.map((g) => (
          <div key={g.title} className={styles.group}>
            <h2>{g.title}</h2>
            <Accordion name={g.title} items={g.items} />
          </div>
        ))}
      </Section>
    </>
  );
}
