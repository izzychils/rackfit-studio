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
            Open a piece in the <Link href="/studio">studio</Link>, choose “Try it on a body”, and set your own measurements. Each
            size then says whether it should fit you, and why, in plain words.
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
            The first preview is made on your own device. The photo is sent only if you ask for the AI picture, tick both boxes
            and press send. RackFit does not keep it. The full story is on the <Link href="/privacy">privacy page</Link>.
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
        body: (
          <p>
            They stay in this browser tab while you draw. When you add the tee to your cart, the artwork is sent to us so it can
            be printed. Only you and the shop can open it.
          </p>
        ),
      },
    ],
  },
  {
    title: 'Buying',
    items: [
      {
        title: 'How do I pay?',
        front: true,
        body: (
          <p>
            On Paystack’s own page, by card or any other way they offer. RackFit never sees your card. If the checkout says
            “practice payment”, the shop is not taking money yet and nothing is charged.
          </p>
        ),
      },
      {
        title: 'When will it arrive?',
        body: (
          <p>
            Choose your state at the <Link href="/checkout">checkout</Link> and you will see the fee and the dates before you pay.
            A piece with your own design takes a few days longer, because it is printed first.
          </p>
        ),
      },
      {
        title: 'My payment did not go through',
        body: (
          <p>
            Your order keeps its pieces for 30 minutes. Open it again and press “Try paying again”. You will not be charged twice.
          </p>
        ),
      },
      {
        title: 'How do I find my order again?',
        body: (
          <p>
            With an account, it is on your <Link href="/account">account page</Link>. As a guest, keep the address of the order
            page. We do not send emails yet.
          </p>
        ),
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
            No. You can try things on, design and buy as a guest. An account keeps your outfit, cart and orders together on every
            device.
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
