import type { ReactNode } from 'react';
import { Icon } from '../Icon';
import styles from './Accordion.module.css';

interface AccordionProps {
  items: readonly { title: string; body: ReactNode }[];
  /** Items that share a name close each other. */
  name: string;
}

export function Accordion({ items, name }: AccordionProps) {
  return (
    <div className={styles.list}>
      {items.map((item, i) => (
        <details key={item.title} name={name} open={i === 0} className={styles.item}>
          <summary>
            {item.title}
            <Icon name="plus" size={20} />
          </summary>
          <div className={styles.body}>{item.body}</div>
        </details>
      ))}
    </div>
  );
}
