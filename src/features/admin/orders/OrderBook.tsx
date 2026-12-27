'use client';

import { useState } from 'react';
import { Chip, EmptyState, SearchBar, Skeleton } from '@/components/ui';
import { orders, type OrderQuery } from '../api';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Pager } from '../parts/Pager';
import panel from '../parts/Panel.module.css';
import { TO_DO } from '../parts/StatusBadge';
import { useTyped } from '../parts/use-typed';
import { useResource } from '../use-resource';
import { OrderTable } from './OrderTable';

type View = 'all' | 'attention' | NonNullable<OrderQuery['status']>;
const VIEWS: readonly { value: View; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'attention', label: 'Needs a look' },
  ...(['paid', 'shipped', 'delivered', 'processing', 'cancelled'] as const).map((value) => ({ value, label: TO_DO[value] })),
];

export function OrderBook({ view: opening }: { view?: string | undefined }) {
  const [view, setView] = useState<View>(VIEWS.find((v) => v.value === opening)?.value ?? 'all');
  const [text, setText, search] = useTyped();
  const [page, setPage] = useState(1);
  // A new question starts again from its first page.
  const question = `${view}#${search}`;
  const [asked, setAsked] = useState(question);
  if (asked !== question) {
    setAsked(question);
    setPage(1);
  }
  const { data, error, loading, reload } = useResource(`${question}#${page}`, () =>
    orders.list({
      page,
      search,
      ...(view === 'attention' ? { needs_attention: true } : view !== 'all' && { status: view }),
    }),
  );
  const filtered = search !== '' || view !== 'all';
  return (
    <>
      <PageHead
        title="Orders"
        lead="An order nobody pays for within an hour is cancelled by itself, and its pieces go back on sale."
      />
      <div className={panel.stack}>
        <SearchBar value={text} onChange={setText} label="Search orders" placeholder="Order number, name or email" />
        <div className={panel.chips} role="group" aria-label="Which orders">
          {VIEWS.map((v) => {
            const count = data?.counts[v.value];
            return (
              <Chip
                key={v.value}
                selected={view === v.value}
                onClick={() => setView(v.value)}
                {...(count !== undefined && { count })}
              >
                {v.label}
              </Chip>
            );
          })}
        </div>
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.items.length > 0 && (
        <>
          <OrderTable orders={data.items} loading={loading} />
          <Pager page={page} pages={data.pages} total={data.total} what="orders" onChange={setPage} />
        </>
      )}
      {data && data.items.length === 0 && (
        <EmptyState icon="cart" title={filtered ? 'Nothing matches that' : 'No orders yet'}>
          {filtered ? 'Try another word, or show all orders.' : 'They show up here as soon as somebody checks out.'}
        </EmptyState>
      )}
    </>
  );
}
