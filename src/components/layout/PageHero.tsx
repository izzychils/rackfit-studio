import type { ReactNode } from 'react';
import { Headline } from '@/components/motion/Headline';
import styles from './PageHero.module.css';

/** The top of an ordinary page: a headline, a line under it, and any controls. */
export function PageHero({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.hero}>
      <Headline className={styles.title}>{title}</Headline>
      {lead && <p className={styles.lead}>{lead}</p>}
      {children}
    </div>
  );
}
