'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, ButtonLink, EmptyState, Icon, SearchBar, Segments, Skeleton, Switch } from '@/components/ui';
import { wardrobe } from '@/content';
import { stillPath } from '@/features/studio/pieces';
import { products, type AdminProduct } from '../api';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Pager } from '../../parts/Pager';
import { useAction, useResource } from '../../use-resource';
import { ImportPieces } from './ImportPieces';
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
  const [text, setText] = useState('');
  const [query, setQuery] = useState<{ search: string; shown: Shown; page: number }>({ search: '', shown: 'all', page: 1 });
  const { data, error, loading, reload } = useResource(JSON.stringify(query), () =>
    products.list({
      page: query.page,
      page_size: PAGE_SIZE,
      search: query.search,
      is_active: query.shown === 'all' ? undefined : query.shown === 'shown',
    }),
  );
  // Ask once the typing pauses, not for every letter.
  useEffect(() => {
    const timer = setTimeout(() => setQuery((q) => (q.search === text.trim() ? q : { ...q, search: text.trim(), page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const filtered = query.search !== '' || query.shown !== 'all';
  return (
    <>
      <PageHead title="Products" lead="What the shop sells. Changes show up in the shop straight away.">
        <ButtonLink href="/admin/service/products/new" icon="plus">
          New product
        </ButtonLink>
      </PageHead>
      <div className={styles.filters}>
        <SearchBar value={text} onChange={setText} label="Search products" placeholder="Name, id or category" />
        <Segments
          name="shown"
          legend="Show"
          options={SHOWN}
          value={query.shown}
          onChange={(shown) => setQuery((q) => ({ ...q, shown, page: 1 }))}
        />
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={420} />}
      {data && data.products.length > 0 && (
        <div className={styles.list} data-loading={loading}>
          <ul>
            {data.products.map((p) => (
              <ProductRow key={p.id} product={p} onChange={reload} />
            ))}
          </ul>
          <Pager at={data.pagination} what="products" onChange={(page) => setQuery((q) => ({ ...q, page }))} />
        </div>
      )}
      {data && data.products.length === 0 && (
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

/** The seller's picture, or our own render of the same piece. */
function pictureOf(product: AdminProduct): string | null {
  const own = product.colourways.find((c) => c.garment_image_url)?.garment_image_url;
  if (own) return own;
  const piece = wardrobe.find(product.id);
  return piece ? stillPath(piece, piece.colorways[0]!) : null;
}

function ProductRow({ product, onChange }: { product: AdminProduct; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const picture = pictureOf(product);
  const pictures = product.colourways.filter((c) => c.garment_image_url).length;
  const wantsPictures = product.modes.includes('photo') && pictures < product.colourways.length;
  return (
    <li>
      <div className={styles.thumb}>
        {picture ? <Image src={picture} alt="" width={160} height={160} /> : <Icon name="image" size={24} />}
      </div>
      <div className={styles.name}>
        <Link href={`/admin/service/products/${encodeURIComponent(product.id)}`}>{product.name}</Link>
        <p>
          {product.category ?? 'No category'}, {product.colourways.length}{' '}
          {product.colourways.length === 1 ? 'colour' : 'colours'}
        </p>
      </div>
      <PriceBox key={`${product.price}-${product.currency}`} product={product} onChange={onChange} />
      <p className={styles.photos}>
        {wantsPictures ? (
          <Badge tone="alert">{product.colourways.length - pictures} without a picture</Badge>
        ) : (
          <span>{product.photo_try_on ? 'Photo try-on ready' : 'No photo try-on'}</span>
        )}
      </p>
      <div className={styles.toggle} aria-busy={busy}>
        <Switch
          checked={product.is_active}
          onChange={(is_active) => void run(() => products.update(product.id, { is_active })).then((ok) => ok && onChange())}
        >
          <span className="sr-only">{product.name}: </span>In the shop
        </Switch>
      </div>
      {error && <Failed error={error} />}
    </li>
  );
}
