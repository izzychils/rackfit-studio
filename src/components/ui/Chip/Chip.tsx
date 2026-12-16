import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import styles from './Chip.module.css';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
  /** How many results the filter holds. */
  count?: number;
}

/** One choice in a row of filters. */
export function Chip({ selected, count, className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button type={type} aria-pressed={selected} className={cn(styles.chip, className)} {...rest}>
      {children}
      {count !== undefined && <span className={styles.count}>{count}</span>}
    </button>
  );
}
