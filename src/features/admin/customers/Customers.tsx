'use client';

import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, SearchBar, Skeleton } from '@/components/ui';
import { customers } from '../api';
import { formatDay } from '../parts/format';
import { naira } from '../parts/money';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Pager } from '../parts/Pager';
import styles from '../parts/Table.module.css';
import { useTyped } from '../parts/use-typed';
import { useResource } from '../use-resource';

/** Everybody with an account. Only to look at: people change their own details. */
export function Customers() {
  const [text, setText, search] = useTyped();
  const [page, setPage] = useState(1);
  const [asked, setAsked] = useState(search);
  if (asked !== search) {
    setAsked(search);
    setPage(1);
  }
  const { data, error, loading, reload } = useResource(`${search}#${page}`, () => customers.list({ page, search }));
  return (
    <>
      <PageHead title="Customers" lead="Everybody with an account. Their measurements are private, so they are not shown here." />
      <SearchBar value={text} onChange={setText} label="Search customers" placeholder="Name or email" />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.items.length > 0 && (
        <>
          <div className={styles.wrap} data-loading={loading}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Since</th>
                  <th scope="col" data-number>
                    Paid orders
                  </th>
                  <th scope="col" data-number>
                    Spent
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">
                      {c.name}
                      <small>{c.email}</small>
                    </th>
                    <td data-label="Phone">{c.phone ?? '–'}</td>
                    <td data-label="Since">{c.since ? formatDay(c.since.slice(0, 10)) : '–'}</td>
                    <td data-label="Paid orders" data-number>
                      {c.orders}
                    </td>
                    <td data-label="Spent" data-number>
                      {naira(c.spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={data.pages} total={data.total} what="customers" onChange={setPage} />
        </>
      )}
      {data && data.items.length === 0 && (
        <EmptyState icon="user" title={search ? 'Nobody matches that' : 'No customers yet'}>
          {search ? (
            'Try part of a name or an email address.'
          ) : (
            <>
              They show up once they make an account <Link href="/sign-up">in the shop</Link>.
            </>
          )}
        </EmptyState>
      )}
    </>
  );
}
