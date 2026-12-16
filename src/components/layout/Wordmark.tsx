import Link from 'next/link';
import { SITE } from '@/config/site';
import styles from './Wordmark.module.css';

/** The name on a rail: a bar, a hook, and the word hanging from it. */
export function Wordmark() {
  return (
    <Link href="/" className={styles.mark} aria-label={`${SITE.name}, home`}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden focusable={false}>
        <path d="M2 4.500h22" />
        <path d="M13 4.500v3.200c0 1.200 2.400 1.600 2.400 3.300 0 1.300-1 2-2.400 2L3.600 19.400c-1.600 1-.9 3.100.9 3.100h17c1.800 0 2.500-2.100.9-3.100L13 13" />
      </svg>
      {SITE.name}
    </Link>
  );
}
