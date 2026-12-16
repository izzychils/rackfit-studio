import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import styles from './Card.module.css';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Lifts on hover. For cards that are, or contain, one link. */
  lively?: boolean;
  padded?: boolean;
}

export function Card({ lively = false, padded = true, className, ...rest }: CardProps) {
  return <div className={cn(styles.card, lively && styles.lively, padded && styles.padded, className)} {...rest} />;
}
