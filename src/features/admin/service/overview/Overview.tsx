'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Segments, Skeleton } from '@/components/ui';
import { products, tryOns } from '../api';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { useAdmin } from '../session';
import { useResource } from '../../use-resource';
import { DailyChart } from './DailyChart';
import { FailureList } from './FailureList';
import styles from './Overview.module.css';
import { Tiles } from './Tiles';

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const;
/** Under this many credits, a busy day could run out before anyone looks. */
const LOW_CREDITS = 15;

export function Overview() {
  const [days, setDays] = useState<(typeof RANGES)[number]['value']>('7');
  const name = useAdmin((s) => s.admin?.first_name);
  const stats = useResource(`stats-${days}`, () => tryOns.stats(Number(days)));
  const account = useResource('account', tryOns.account);
  const stock = useResource('stock', () => products.list({ page: 1, page_size: 1 }));
  const credits = account.data?.credits ?? null;
  const empty = stock.data?.pagination.total === 0;

  return (
    <>
      <PageHead title={name ? `Hello, ${name}` : 'Overview'} lead="How photo try-on is doing, and what needs a look.">
        <Segments name="range" legend="Period" options={RANGES} value={days} onChange={setDays} />
      </PageHead>

      {empty && (
        <Notice>
          <strong>The shop has no products in the API yet.</strong> It is showing its own list.{' '}
          <Link href="/admin/service/products">Add them in one go</Link>, then set prices.
        </Notice>
      )}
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
          <Tiles stats={stats.data} account={account.data} low={LOW_CREDITS} />
          <section className={styles.panel} aria-labelledby="daily-title">
            <h2 id="daily-title">Try-ons each day</h2>
            <DailyChart series={stats.data.series} />
          </section>
          <section className={styles.panel} aria-labelledby="failures-title">
            <h2 id="failures-title">Why some did not work</h2>
            <FailureList counts={stats.data.failures_by_code} />
          </section>
        </div>
      ) : (
        !stats.error && (
          <div className={styles.data} role="status" aria-label="Loading statistics">
            <Skeleton height={150} />
            <Skeleton height={340} />
          </div>
        )
      )}
    </>
  );
}
