import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import styles from './Section.module.css';

interface SectionProps extends HTMLAttributes<HTMLElement> {
  /** Less space above, for a section that belongs to the one before it. */
  close?: boolean;
}

/** One band of a page, centred and with even space around it. */
export function Section({ close = false, className, ...rest }: SectionProps) {
  return <section className={cn(styles.section, close && styles.close, className)} {...rest} />;
}
