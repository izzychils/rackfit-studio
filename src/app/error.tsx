'use client';

import { useEffect } from 'react';
import { Button, ButtonLink } from '@/components/ui';
import styles from '@/components/layout/StatusPage.module.css';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className={styles.page}>
      <h1 className="display">
        A thread <em>came loose</em>
      </h1>
      <p>Something on this page stopped working. Trying again usually fixes it.</p>
      <div>
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" tone="secondary">
          Back to the start
        </ButtonLink>
      </div>
    </main>
  );
}
