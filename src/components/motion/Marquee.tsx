import type { ReactNode } from 'react';
import styles from './Marquee.module.css';

/** A row that drifts sideways without end. It pauses under the pointer. */
export function Marquee({ children, seconds = 48 }: { children: ReactNode; seconds?: number }) {
  return (
    <div className={styles.window}>
      <div className={styles.track} style={{ animationDuration: `${seconds}s` }}>
        <div className={styles.run}>{children}</div>
        <div className={styles.run} aria-hidden inert>
          {children}
        </div>
      </div>
    </div>
  );
}
