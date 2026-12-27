'use client';

import { useState } from 'react';
import { Chip, EmptyState, SearchBar, Skeleton } from '@/components/ui';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Pager } from '../../parts/Pager';
import { pagerAt } from '../../parts/pages';
import panel from '../../parts/Panel.module.css';
import { useTyped } from '../../parts/use-typed';
import { useResource } from '../../use-resource';
import { ordersApi } from '../api';
import { OrderTable } from './OrderTable';

const VIEWS = [
  { value: 'all', label: 'All' },
  { value: 'prepare', label: 'To prepare' },
  { value: 'dispatched', label: 'On the way' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'unpaid', label: 'Not paid' },
  { value: 'check', label: 'Payments to check' },
] as const;

export function OrderBook({ view: opening = 'all' }: { view?: string }) {
  const [view, setView] = useState<string>(VIEWS.find((v) => v.value === opening)?.value ?? 'all');
  const [text, setText, q] = useTyped();
  const [page, setPage] = useState(0);
  // A new question starts again from its first page.
  const [asked, setAsked] = useState(`${view}#${q}`);
  if (asked !== `${view}#${q}`) {
    setAsked(`${view}#${q}`);
    setPage(0);
  }
  const filters = { view, q, page };
  const { data, error, loading, reload } = useResource(JSON.stringify(filters), () => ordersApi.list(filters));
  return (
    <>
      <PageHead title="Orders" lead="Totals and delivery fees stay as they were agreed, whatever changes in the shop later." />
      <div className={panel.stack}>
        <SearchBar value={text} onChange={setText} label="Search orders" placeholder="Order number, name or email" />
        <div className={panel.chips} role="group" aria-label="Which orders">
          {VIEWS.map((v) => (
            <Chip key={v.value} selected={view === v.value} onClick={() => setView(v.value)}>
              {v.label}
            </Chip>
          ))}
        </div>
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.rows.length > 0 && (
        <>
          <OrderTable rows={data.rows} loading={loading} />
          <Pager at={pagerAt(page, data.total)} what="orders" onChange={(n) => setPage(n - 1)} />
        </>
      )}
      {data && data.rows.length === 0 && (
        <EmptyState icon="cart" title={q || view !== 'all' ? 'Nothing matches that' : 'No orders yet'}>
          {q || view !== 'all' ? 'Try another word, or show all orders.' : 'They show up here as soon as somebody checks out.'}
        </EmptyState>
      )}
    </>
  );
}
