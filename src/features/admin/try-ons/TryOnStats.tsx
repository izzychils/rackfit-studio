import { useState } from 'react';
import { Segments, Skeleton } from '@/components/ui';
import { tryOns } from '../api';
import { Failed, Notice } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import { useResource } from '../use-resource';
import { DailyChart } from './DailyChart';
import { FailureList } from './FailureList';
import styles from './TryOnStats.module.css';
import { TryOnTiles } from './TryOnTiles';

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const;
/** Under this many credits, a busy day could run out before anyone looks. */
const LOW_CREDITS = 15;

/** How photo try-on is doing, and what it costs. */
export function TryOnStats() {
  const [days, setDays] = useState<(typeof RANGES)[number]['value']>('7');
  const stats = useResource(`stats-${days}`, () => tryOns.stats(Number(days)));
  const account = useResource('account', tryOns.account);
  const credits = account.data?.credits ?? null;

  return (
    <section className={styles.stats} aria-labelledby="try-on-title">
      <header>
        <h2 id="try-on-title">Photo try-on</h2>
        <Segments name="range" legend="Period" options={RANGES} value={days} onChange={setDays} />
      </header>
      {credits !== null && credits < LOW_CREDITS && (
        <Notice tone="alert">
          <strong>{credits === 0 ? 'Clothsy is out of credits.' : `Only ${credits} Clothsy credits left.`}</strong> When they run
          out, the camera disappears from the shop. Top up at Clothsy, or lower the daily limit on the API server.
        </Notice>
      )}
      {account.error && <Failed error={account.error} onRetry={account.reload} />}
      {stats.error && <Failed error={stats.error} onRetry={stats.reload} />}
      {stats.data ? (
        <div className={styles.data} data-loading={stats.loading}>
          <TryOnTiles stats={stats.data} account={account.data} low={LOW_CREDITS} />
          <Panel title="Try-ons each day">
            <DailyChart series={stats.data.series} />
          </Panel>
          <Panel title="Why some did not work">
            <FailureList counts={stats.data.failures_by_code} />
          </Panel>
        </div>
      ) : (
        !stats.error && (
          <div className={styles.data} role="status" aria-label="Loading statistics">
            <Skeleton height={150} />
            <Skeleton height={340} />
          </div>
        )
      )}
    </section>
  );
}
