import Image from 'next/image';
import Link from 'next/link';
import { Marquee } from '@/components/motion/Marquee';
import { catalog } from '@/content';
import { stillPath } from '@/features/studio/pieces';
import styles from './StillsRow.module.css';

/** One of everything, drifting past. */
export function StillsRow() {
  const pieces = catalog.products.filter((_, i) => i % 2 === 0);
  return (
    <div className={styles.band}>
      <Marquee seconds={70}>
        {pieces.map((p) => (
          <Link key={p.id} href={`/shop/${p.id}`} className={styles.piece} title={p.name}>
            <Image src={stillPath(p, p.colorways[0]!)} alt={p.name} width={240} height={240} />
          </Link>
        ))}
      </Marquee>
    </div>
  );
}
