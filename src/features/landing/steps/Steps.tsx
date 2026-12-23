import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '@/components/motion/Reveal';
import { Icon } from '@/components/ui';
import styles from './Steps.module.css';

const STEPS = [
  {
    title: 'Pick a piece',
    text: 'Pull the rail along and tap what you like. It turns round so you can see the back too.',
    href: '/studio',
    link: 'Browse the rail',
    tone: '#dcd3ee',
    images: [
      '/assets/garments/atlas-varsity.forest.png',
      '/assets/garments/halo-bomber.lilac.png',
      '/assets/garments/summit-puffer.ember.png',
    ],
  },
  {
    title: 'Set your body',
    text: 'Give the mannequin your chest, waist and hip. Two sizes hang side by side, so you see the difference.',
    href: '/studio?item=halo-bomber&room=avatar&size=m&vs=xxl',
    link: 'Compare two sizes',
    tone: '#d7e8dd',
    images: ['/assets/looks/slow-sunday.png', '/assets/looks/long-lunch.png'],
  },
  {
    title: 'See it on you',
    text: 'Add one photo to check the colour and the shape. AI makes that picture, so use step two for the size.',
    href: '/studio?item=field-overshirt&room=photo',
    link: 'Try it on a photo',
    tone: '#f0dccf',
    images: ['/assets/garments/cove-camp-shirt.coral.png'],
  },
] as const;

/** The whole idea in three moves. */
export function Steps() {
  return (
    <Reveal each="li">
      <ol className={styles.steps}>
        {STEPS.map((step, i) => (
          <li key={step.title} style={{ background: step.tone }}>
            <span className={styles.number} aria-hidden>
              {i + 1}
            </span>
            <h3 className="display">{step.title}</h3>
            <p>{step.text}</p>
            <Link href={step.href}>
              {step.link}
              <Icon name="arrow" size={18} />
            </Link>
            <div className={styles.picture} data-step={i + 1} aria-hidden>
              {step.images.map((src) => (
                <Image key={src} src={src} alt="" width={420} height={420} sizes="260px" />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}
