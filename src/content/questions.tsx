import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Question {
  title: string;
  body: ReactNode;
  /** Common enough to answer on the landing page too. */
  front?: boolean;
}

/** Every question the site answers, by subject. */
export const QUESTIONS: readonly { title: string; items: readonly Question[] }[] = [
  {
    title: 'Sizes',
    items: [
      {
        title: 'Which size should I pick?',
        front: true,
        body: (
          <p>
            Open a piece in the <Link href="/studio">studio</Link>, choose “Compare sizes on a body”, and type your own
            measurements. If the piece has enough information, the fit report names a size and shows why.
          </p>
        ),
      },
      {
        title: 'How do I measure my chest?',
        body: (
          <p>
            Wrap a soft tape around the fullest part, under your arms and flat across your back. Breathe normally and read it
            where it meets. No tape? Use a string, then lay it along a ruler.
          </p>
        ),
      },
      {
        title: 'What does “shown stretched” mean?',
        body: (
          <p>
            That size is smaller than the body you set, so the real one would not close. We still show it, pulled tight, so you
            can see how far off it is. Try a larger size.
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
        front: true,
        body: (
          <p>
            It is sent only when you tick both boxes and press send. RackFit does not keep it. The full story is on the{' '}
            <Link href="/privacy">privacy page</Link>.
          </p>
        ),
      },
      {
        title: 'Does the photo show how it will fit?',
        front: true,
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
        front: true,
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
