'use client';

import { useEffect, useState } from 'react';
import { Badge, EmptyState, Select, Skeleton, TextField } from '@/components/ui';
import { tryOns, type TryOnRecord } from '../api';
import { adviceFor } from './failure-advice';
import { formatMoment } from '../parts/format';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Pager } from '../parts/Pager';
import { useResource } from '../use-resource';
import styles from './TryOnLog.module.css';

/** The API has no filter for expired. Those are finished ones past their 23 hours. */
const FILTERS = [
  { value: '', label: 'Any' },
  { value: 'ready', label: 'Worked' },
  { value: 'failed', label: 'Failed' },
  { value: 'pending', label: 'Still running' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const STATUS: Record<TryOnRecord['status'], readonly [label: string, tone: 'good' | 'alert' | 'accent' | 'plain']> = {
  ready: ['Worked', 'good'],
  failed: ['Failed', 'alert'],
  pending: ['Running', 'accent'],
  expired: ['Worked, now expired', 'plain'],
};
const BLANK = { status: '' as Filter, variant_id: '', date_from: '', date_to: '' };

export function TryOnLog({ status }: { status?: string }) {
  const [filters, setFilters] = useState(() => ({ ...BLANK, status: FILTERS.find((f) => f.value === status)?.value ?? '' }));
  const [page, setPage] = useState(1);
  const [piece, setPiece] = useState('');
  const change = (next: Partial<typeof filters>) => {
    setPage(1);
    setFilters((f) => ({ ...f, ...next }));
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setFilters((f) => (f.variant_id === piece.trim() ? f : { ...f, variant_id: piece.trim() }));
    }, 400);
    return () => clearTimeout(timer);
  }, [piece]);

  const { data, error, loading, reload } = useResource(JSON.stringify([filters, page]), () =>
    tryOns.list({ page, page_size: 25, ...filters }),
  );

  return (
    <>
      <PageHead
        title="Try-ons"
        lead="Every photo try-on, newest first. Nothing here says who the shopper was, and photos are never kept."
      />
      <div className={styles.filters}>
        <Select label="Result" value={filters.status} options={FILTERS} onChange={(s) => change({ status: s })} />
        <TextField
          label="Piece and colour"
          placeholder="halo-bomber.lilac"
          autoComplete="off"
          spellCheck={false}
          value={piece}
          onChange={(e) => setPiece(e.currentTarget.value)}
        />
        <TextField
          label="From"
          type="date"
          max={filters.date_to || undefined}
          value={filters.date_from}
          onChange={(e) => change({ date_from: e.currentTarget.value })}
        />
        <TextField
          label="To"
          type="date"
          min={filters.date_from || undefined}
          value={filters.date_to}
          onChange={(e) => change({ date_to: e.currentTarget.value })}
        />
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.items.length === 0 && (
        <EmptyState icon="camera" title="No try-ons here">
          Nobody has tried a piece on a photo with these filters.
        </EmptyState>
      )}
      {data && data.items.length > 0 && (
        <div className={styles.log} data-loading={loading}>
          <div className={styles.scroll} role="region" aria-label="Try-ons" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Piece</th>
                  <th scope="col">Started</th>
                  <th scope="col">Result</th>
                  <th scope="col">Took</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <Row key={t.id} tryOn={t} />
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={data.pages} total={data.total} what="try-ons" onChange={setPage} />
        </div>
      )}
    </>
  );
}

function Row({ tryOn: t }: { tryOn: TryOnRecord }) {
  const [label, tone] = STATUS[t.status];
  return (
    <tr>
      <th scope="row">
        {t.title ?? t.variant_id}
        <small>{t.variant_id}</small>
      </th>
      <td className="numeric">{formatMoment(t.created_at)}</td>
      <td>
        <Badge tone={tone}>{label}</Badge> {t.simulated && <Badge>Simulated</Badge>}
        {t.failure_code && (
          <small>
            {adviceFor(t.failure_code).title}
            {t.refunded && '. The try was given back'}
          </small>
        )}
      </td>
      <td className="numeric">{t.duration_seconds === null ? '–' : `${Math.round(t.duration_seconds)} s`}</td>
    </tr>
  );
}
