'use client';

import { useState } from 'react';
import { EmptyState, Skeleton } from '@/components/ui';
import { formatMoment } from '../../parts/format';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Pager } from '../../parts/Pager';
import { pagerAt } from '../../parts/pages';
import styles from '../../parts/Table.module.css';
import { useResource } from '../../use-resource';
import { auditApi } from '../api';

export function AuditLog() {
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useResource(`audit-${page}`, () => auditApi.list(page));
  return (
    <>
      <PageHead title="Audit" lead="Who changed what, when and why. Nobody can edit or delete this list." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.rows.length === 0 && (
        <EmptyState icon="clock" title="Nothing has been changed yet">
          Every change made in this dashboard is written down here.
        </EmptyState>
      )}
      {data && data.rows.length > 0 && (
        <>
          <div className={styles.wrap} data-loading={loading}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">What</th>
                  <th scope="col">On</th>
                  <th scope="col">Why</th>
                  <th scope="col">Who</th>
                  <th scope="col">When</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.action}</th>
                    <td data-label="On">
                      <span>
                        {r.entity} <small>{r.entityId}</small>
                      </span>
                    </td>
                    <td data-label="Why" {...(!r.reason && { 'data-optional': true })}>
                      {r.reason}
                    </td>
                    <td data-label="Who">{r.actor}</td>
                    <td data-label="When">{formatMoment(r.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager at={pagerAt(page, data.total)} what="changes" onChange={(n) => setPage(n - 1)} />
        </>
      )}
    </>
  );
}
