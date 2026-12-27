'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, ButtonLink, EmptyState, Icon, SearchBar, Segments, Skeleton, Switch } from '@/components/ui';
import { products, type AdminProduct } from '../api';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Pager } from '../parts/Pager';
import { useTyped } from '../parts/use-typed';
import { useAction, useResource } from '../use-resource';
import { ImportPieces } from './ImportPieces';
import { pictureFor } from './ColourRow';
import { PriceBox } from './PriceBox';
import styles from './products.module.css';

const SHOWN = [
  { value: 'all', label: 'All' },
  { value: 'shown', label: 'In the shop' },
  { value: 'hidden', label: 'Hidden' },
] as const;
type Shown = (typeof SHOWN)[number]['value'];
const PAGE_SIZE = 20;

export function ProductList() {
  const [text, setText, search] = useTyped();
  const [shown, setShown] = useState<Shown>('all');
  const [page, setPage] = useState(1);
  // A new question starts again from its first page.
  const question = `${shown}#${search}`;
  const [asked, setAsked] = useState(question);
  if (asked !== question) {
    setAsked(question);
    setPage(1);
  }
  const { data, error, loading, reload } = useResource(`${question}#${page}`, () =>
    products.list({ page, page_size: PAGE_SIZE, search, is_active: shown === 'all' ? undefined : shown === 'shown' }),
  );
  const filtered = search !== '' || shown !== 'all';
  return (
    <>
      <PageHead title="Products" lead="What the shop sells. The shop shows a change within a minute.">
        <ButtonLink href="/admin/products/new" icon="plus">
          New product
        </ButtonLink>
      </PageHead>
      <div className={styles.filters}>
        <SearchBar value={text} onChange={setText} label="Search products" placeholder="Name, id or material" />
        <Segments name="shown" legend="Show" options={SHOWN} value={shown} onChange={setShown} />
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.items.length > 0 && (
        <div className={styles.list} data-loading={loading}>
          <ul>
            {data.items.map((p) => (
              <ProductRow key={p.id} product={p} onChange={reload} />
            ))}
          </ul>
          <Pager page={page} pages={data.pages} total={data.total} what="products" onChange={setPage} />
        </div>
      )}
      {data && data.items.length === 0 && (
        <EmptyState icon="tag" title={filtered ? 'Nothing matches that' : 'No products yet'}>
          {filtered
            ? 'Try another word, or show all products.'
            : 'Add the studio pieces below in one go, or make a new product. Until then the shop shows its own list.'}
        </EmptyState>
      )}
      <ImportPieces onDone={reload} />
    </>
  );
}

function ProductRow({ product, onChange }: { product: AdminProduct; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const { id, name, colorways, modes, price } = product;
  const picture = colorways.map((c) => pictureFor(product, c)).find((p) => p !== null);
  const ready = colorways.filter((c) => c.photo).length;
  return (
    <li>
      <div className={styles.thumb}>
        {picture ? <Image src={picture} alt="" width={160} height={160} /> : <Icon name="image" size={24} />}
      </div>
      <div className={styles.name}>
        <Link href={`/admin/products/${encodeURIComponent(id)}`}>{name}</Link>
        <p>
          {product.category}, {colorways.length} {colorways.length === 1 ? 'colour' : 'colours'}
        </p>
      </div>
      <PriceBox key={`${price.amount}-${price.currency}-${price.placeholder}`} product={product} onChange={onChange} />
      <p className={styles.photos}>
        {!modes.includes('photo') ? (
          'No photo try-on'
        ) : ready < colorways.length ? (
          <Badge tone="alert">{colorways.length - ready} without a try-on picture</Badge>
        ) : (
          'Photo try-on ready'
        )}
      </p>
      <div className={styles.toggle} aria-busy={busy}>
        <Switch
          checked={product.isActive}
          onChange={(isActive) => void run(() => products.update(id, { isActive })).then((ok) => ok && onChange())}
        >
          <span className="sr-only">{name}: </span>In the shop
        </Switch>
      </div>
      {error && <Failed error={error} />}
    </li>
  );
}
