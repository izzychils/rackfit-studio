'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ButtonLink, Skeleton } from '@/components/ui';
import type { Overview as Figures } from '@/domain/shop/contract';
import { formatKobo } from '@/domain/shop/money';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { useResource } from '../../use-resource';
import { overviewApi } from '../api';
import { OrderTable } from '../orders/OrderTable';
import { useMay, useStaff } from '../session';
import { LowStock } from './LowStock';
import styles from './Overview.module.css';
import { SalesChart } from './SalesChart';

export function Overview() {
  const name = useStaff((s) => s.session?.account?.name.split(' ')[0]);
  const orders = useMay('orders.read');
  const { data, error, loading, reload } = useResource('overview', overviewApi.read);
  return (
    <>
      <PageHead title={name ? `Hello, ${name}` : 'Overview'} lead="What came in, and what needs a hand." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && (
        <div className={panel.stack} role="status" aria-label="Loading the figures">
          <Skeleton height={140} />
          <Skeleton height={340} />
        </div>
      )}
      {data && (
        <div className={styles.data} data-loading={loading}>
          {data.practice && orders && (
            <Notice>
              <strong>Payments are only practised.</strong> No Paystack key is set, so no money moves. The figures below are of
              practice orders.
            </Notice>
          )}
          {orders ? <Money data={data} /> : <Tile label="Pieces in the shop" value={data.published} note="Published products" />}
          <Panel title="Running low" lead="Five or fewer left to sell, in pieces the shop is showing.">
            <LowStock rows={data.low} />
          </Panel>
          {orders && (
            <Panel
              title="Latest orders"
              tools={
                <ButtonLink href="/admin/orders" tone="secondary" size="small" trailing="arrow">
                  All orders
                </ButtonLink>
              }
            >
              {data.recent.length > 0 ? (
                <OrderTable rows={data.recent} />
              ) : (
                <p className={panel.quiet}>No orders yet. They show up here as soon as somebody checks out.</p>
              )}
            </Panel>
          )}
        </div>
      )}
    </>
  );
}

function Money({ data }: { data: Figures }) {
  return (
    <>
      <dl className={styles.tiles}>
        <Tile
          label={data.practice ? 'Practice sales' : 'Sales'}
          value={formatKobo(data.salesKobo)}
          note={`${data.paidOrders} ${data.paidOrders === 1 ? 'paid order' : 'paid orders'}, without cancelled ones`}
        />
        <Tile
          label="To prepare"
          value={data.toPrepare}
          note={data.toPrepare > 0 ? <Link href="/admin/orders?view=prepare">Paid, not sent yet</Link> : 'Nothing is waiting'}
        />
        <Tile
          label="Payments to check"
          value={data.toCheck}
          note={data.toCheck > 0 ? <Link href="/admin/orders?view=check">Paid after time ran out</Link> : 'All clear'}
        />
        <Tile label="Pieces in the shop" value={data.published} note="Published products" />
      </dl>
      <Panel title={data.practice ? 'Practice sales each day' : 'Sales each day'}>
        <SalesChart days={data.days} />
      </Panel>
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: ReactNode; note: ReactNode }) {
  return (
    <div className={styles.tile}>
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong>
        <span>{note}</span>
      </dd>
    </div>
  );
}
