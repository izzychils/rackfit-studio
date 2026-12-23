import type { ReactNode } from 'react';
import styles from './parts.module.css';

export function PageHead({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.head}>
      <div>
        <h1 className="display">{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children && <div className={styles.tools}>{children}</div>}
    </div>
  );
}
