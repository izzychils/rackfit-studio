import Image from 'next/image';
import { ButtonLink } from '@/components/ui';
import { STAMPS } from '@/features/designer/artboard';
import styles from './DesignTeaser.module.css';

export function DesignTeaser() {
  return (
    <div className={styles.teaser}>
      <div className={styles.text}>
        <h2 className="display">
          Draw on it. <em>Wear it.</em>
        </h2>
        <p>Words, stamps or your own picture, placed on a flat shirt and printed on moving cloth while you drag.</p>
        <ButtonLink href="/design" tone="accent" size="large" trailing="arrow">
          Design a tee
        </ButtonLink>
      </div>
      <div className={styles.shirt}>
        <Image src="/assets/garments/anchor-tee.chalk.png" alt="" width={560} height={560} />
        <svg viewBox="0 0 100 100" aria-hidden focusable={false}>
          <path d={STAMPS[0].path} />
        </svg>
      </div>
    </div>
  );
}
