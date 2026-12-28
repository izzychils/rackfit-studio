import type { Metadata } from 'next';
import Image from 'next/image';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { ButtonLink, Card } from '@/components/ui';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'For shops',
  description: 'How a shop puts pieces on sale, keeps stock, sends orders and gets paid with RackFit.',
};

/** The pictures are taken from the dashboard itself, by `npm run assets:shop-tour`. */
const STEPS = [
  {
    picture: 'products',
    alt: 'The products page: each piece with its picture, price in naira and a switch that puts it in the shop',
    title: 'Put pieces on sale',
    text: 'Give a piece a name, a price in naira, its colours and pictures, and tick how shoppers can try it. It is in the shop within a minute. Switch it off and it leaves just as fast.',
  },
  {
    picture: 'sizes',
    alt: 'A size chart being typed in, with a box for every measurement of every size',
    title: 'Type in the real size chart',
    text: 'Fit advice is only as good as its numbers. For every size, type in what the tape measure says, how much the cloth stretches, and how the piece is meant to sit.',
  },
  {
    picture: 'advice',
    alt: 'A list of what is still missing before the fit advice can be trusted, and the words shoppers read beside it',
    title: 'See how far the advice can be trusted',
    text: 'The dashboard lists what is still missing and shows what shoppers are told. A number that nobody measured is never passed off as one that was.',
  },
  {
    picture: 'stock',
    alt: 'The stock of one piece: a box for every colour in every size',
    title: 'Count the stock',
    text: 'Every colour in every size has its own count. Add a delivery, or type in what is on the shelf. What has run out cannot be bought.',
  },
  {
    picture: 'order',
    alt: 'A paid order with its pieces, the address and the button that says it is on its way',
    title: 'Pack it and send it',
    text: 'A paid order waits to be packed. Say when it leaves and when it arrives, and the shopper sees both. Notes stay with the team.',
  },
] as const;

const NOT_YET = [
  {
    title: 'One shop',
    text: 'RackFit runs one shop. Sellers cannot sign up and open a shop of their own.',
  },
  {
    title: 'Couriers',
    text: 'There are no labels and no live tracking. You book the courier, and say here when the parcel has left.',
  },
  {
    title: 'Money',
    text: 'Shoppers pay on Paystack’s own page, and only Paystack can mark an order as paid. Refunds are given there too, and written down here.',
  },
  {
    title: 'Finer sizing',
    text: 'There is no box yet for how wide a shoe is, or for how much one finished piece may differ from the next.',
  },
];

export default function ForShopsPage() {
  return (
    <>
      <PageHero
        title={
          <>
            Behind <em>the rail</em>
          </>
        }
        lead="Whatever shoppers see here is set in the RackFit dashboard. These are its own pages, filled with made-up numbers and orders."
      />
      <Section close>
        <ol className={styles.steps}>
          {STEPS.map(({ picture, alt, title, text }) => (
            <li key={picture}>
              <div className={styles.words}>
                <h2 className="display">{title}</h2>
                <p>{text}</p>
              </div>
              <figure>
                <Image
                  src={`/assets/shop-tour/${picture}.webp`}
                  alt={alt}
                  width={1536}
                  height={1152}
                  sizes="(min-width: 960px) 58vw, 100vw"
                />
                <figcaption>Sample data</figcaption>
              </figure>
            </li>
          ))}
        </ol>
      </Section>
      <Section>
        <h2 className={`display ${styles.heading}`}>What it leaves to you</h2>
        <Reveal each="[data-limit]" className={styles.limits}>
          {NOT_YET.map((l) => (
            <Card key={l.title} data-limit="">
              <h3>{l.title}</h3>
              <p>{l.text}</p>
            </Card>
          ))}
        </Reveal>
        <div className={styles.end}>
          <ButtonLink href="/admin" size="large" trailing="arrow">
            Staff sign-in
          </ButtonLink>
          <ButtonLink href="/studio" size="large" tone="secondary">
            See what shoppers get
          </ButtonLink>
        </div>
      </Section>
    </>
  );
}
