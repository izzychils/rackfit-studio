'use client';

import styles from './TemporaryNote.module.css';
import { useAuth } from './store';

/** Said wherever somebody could otherwise lose something they meant to keep. */
export function TemporaryNote() {
  const temporary = useAuth((s) => s.temporary);
  if (!temporary) return null;
  return (
    <p className={styles.note}>
      <strong>This site is running without a database.</strong> Accounts, carts and orders work, but they are forgotten when the
      server restarts.
    </p>
  );
}
