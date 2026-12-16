import Image from 'next/image';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { LOOKS } from '@/content/outfits';
import { lookStill } from '@/features/looks/wear';
import styles from './layout.module.css';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const look = LOOKS[0]!;
  return (
    <div className={styles.split}>
      <main className={styles.form} id="content">
        <Wordmark />
        {children}
      </main>
      <div className={styles.picture} style={{ background: look.tone }}>
        <Image src={lookStill(look)} alt="" width={720} height={1080} priority />
      </div>
    </div>
  );
}
