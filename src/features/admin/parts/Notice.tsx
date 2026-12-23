import type { ReactNode } from 'react';
import { Button, Icon } from '@/components/ui';
import type { ApiFailure } from '@/lib/api';
import styles from './parts.module.css';

/** Something the admin should know. An alert is read out straight away. */
export function Notice({
  tone = 'plain',
  children,
  action,
}: {
  tone?: 'plain' | 'alert' | 'good';
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.notice} data-tone={tone} role={tone === 'alert' ? 'alert' : 'status'}>
      <Icon name={tone === 'good' ? 'check' : tone === 'alert' ? 'alert' : 'spark'} size={19} />
      <div>{children}</div>
      {action}
    </div>
  );
}

export function Failed({ error, onRetry }: { error: ApiFailure; onRetry?: () => void }) {
  return (
    <Notice
      tone="alert"
      action={
        onRetry && (
          <Button tone="secondary" size="small" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {error.message}
    </Notice>
  );
}
