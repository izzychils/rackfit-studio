'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, ButtonLink, Chip, EmptyState, Icon, SearchBar, Select, Skeleton } from '@/components/ui';
import type { AdminProduct } from '@/domain/shop/contract';
import { formatKobo } from '@/domain/shop/money';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import panel from '../../parts/Panel.module.css';
import { ProductBadge } from '../../parts/StatusBadge';
import styles from '../../parts/Table.module.css';
import { useTyped } from '../../parts/use-typed';
import { useResource } from '../../use-resource';
import { categoriesApi, productsApi } from '../api';
import { useMay } from '../session';

const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'In the shop' },
  { value: 'draft', label: 'Drafts' },
  { value: 'archived', label: 'Archived' },
] as const;

export function ProductList() {
  const [text, setText, q] = useTyped();
  const [status, setStatus] = useState<string>('all');
  const [category, setCategory] = useState('all');
  const filters = { q, status, category };
  const { data, error, loading, reload } = useResource(JSON.stringify(filters), () => productsApi.list(filters));
  const categories = useResource('categories', categoriesApi.list);
  const may = useMay('catalog.write');
  const filtered = q !== '' || status !== 'all' || category !== 'all';
  return (
    <>
      <PageHead title="Products" lead="What the shop sells, with its price and stock. Changes show up in the shop straight away.">
        {may && (
          <ButtonLink href="/admin/products/new" icon="plus">
            New product
          </ButtonLink>
        )}
      </PageHead>
      <div className={panel.filters}>
        <SearchBar value={text} onChange={setText} label="Search products" placeholder="Name or web name" />
        <Select
          label="Category"
          value={category}
          options={[{ value: 'all', label: 'All' }, ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))]}
          onChange={setCategory}
        />
        <div className={panel.chips} role="group" aria-label="Which products">
          {STATUSES.map((s) => (
            <Chip key={s.value} selected={status === s.value} onClick={() => setStatus(s.value)}>
              {s.label}
            </Chip>
          ))}
        </div>
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.length > 0 && <ProductTable rows={data} loading={loading} />}
      {data && data.length === 0 && (
        <EmptyState icon="tag" title={filtered ? 'Nothing matches that' : 'No products yet'}>
          {filtered ? 'Try another word, or show all products.' : 'Make the first one. It stays a draft until you publish it.'}
        </EmptyState>
      )}
    </>
  );
}

const priceOf = ({ priceFromKobo: from, priceToKobo: to }: AdminProduct) =>
  from === to ? formatKobo(from) : `${formatKobo(from)} to ${formatKobo(to)}`;

function ProductTable({ rows, loading }: { rows: readonly AdminProduct[]; loading: boolean }) {
  return (
    <div className={styles.wrap} data-loading={loading}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Picture</span>
            </th>
            <th scope="col">Name</th>
            <th scope="col">Category</th>
            <th scope="col">Status</th>
            <th scope="col" data-number>
              Price
            </th>
            <th scope="col" data-number>
              Left to sell
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <span className={styles.picture}>
                  {p.picture ? <Image src={p.picture} alt="" width={120} height={120} /> : <Icon name="image" size={22} />}
                </span>
              </td>
              <th scope="row">
                <span>
                  <Link href={`/admin/products/${p.id}`}>{p.name}</Link>
                  <small>
                    {p.colors} {p.colors === 1 ? 'colour' : 'colours'}, {p.variants} on sale
                  </small>
                </span>
              </th>
              <td data-label="Category">{p.category}</td>
              <td data-label="Status">
                <ProductBadge status={p.status} />
              </td>
              <td data-label="Price" data-number>
                {priceOf(p)}
              </td>
              <td data-label="Left to sell" data-number>
                <span>
                  {p.available > 0 ? p.available : <Badge tone="alert">Sold out</Badge>}
                  {p.stock !== p.available && <small>{p.stock - p.available} set aside</small>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
