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
        front: true,
        body: (
          <p>
            They are exact for the piece you see on the mannequin. Whether a finished one matches depends on whether somebody has
            measured it, and the advice says so every time. Until then, take it as a guide and not as a promise.
          </p>
        ),
      },
      {
        title: 'Does it work for shoes?',
        body: (
          <p>
            Only for length. Type in how long your foot is and it finds the size in that shoe’s own chart. It does not know how
            wide the shoe is or how it is shaped inside, so a wide or narrow foot may need another size.
          </p>
        ),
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
            and press send. RackFit does not keep it. To look around first, use our mannequin instead of a photo. The full story
            is on the <Link href="/privacy">privacy page</Link>.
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
            They stay in this browser tab while you draw. Only when you save the tee does it go to RackFit, with your account. A
            draft is yours alone. A tee you publish can be seen by everybody, with the name you chose beside it.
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
        body: <p>In naira, on Paystack’s own page, by card or any other way they offer. RackFit never sees your card.</p>,
      },
      {
        title: 'When will it arrive?',
        body: (
          <p>
            We send you an email when your payment has arrived and another when the order is delivered. In between you can follow
            it on your <Link href="/orders">orders page</Link>. Delivery is one flat fee, and you see it before you pay.
          </p>
        ),
      },
      {
        title: 'My payment did not go through',
        body: (
          <p>
            Your order keeps its pieces for one hour. Open it on your <Link href="/orders">orders page</Link> and press “Pay now”
            to try again. After the hour it is cancelled by itself, and nothing is owed.
          </p>
        ),
      },
      {
        title: 'How do I find my order again?',
        body: (
          <p>
            Every order is on your <Link href="/orders">orders page</Link> once you are signed in. The emails lead there too.
          </p>
        ),
      },
      {
        title: 'Can I buy a tee with a design on it?',
        body: (
          <p>
            Not yet. You can draw one, publish it and see it on the mannequin. The plain tee it is drawn on is{' '}
            <Link href="/shop/anchor-tee">in the shop</Link>.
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
            Not to look around, use the mannequin, draw a tee or fill a cart. You need one to pay, to save things for later, to
            publish a design, and for the AI picture on your own photo. What is in your cart comes with you when you sign in.
          </p>
        ),
      },
      {
        title: 'The 3D view is slow, or missing',
        body: (
          <p>
            Then RackFit draws the clothes without it. The mannequin still takes your measurements, wears every size, and can be
            turned around. Only the moving cloth is missing. You can switch yourself with “List view” in the studio.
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
