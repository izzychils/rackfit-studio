'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { Button, Chip, EmptyState, SearchBar, Select } from '@/components/ui';
import { catalog } from '@/content';
import { CATEGORIES } from '@/domain/catalog/schema';
import { searchProducts, type Sort } from '@/domain/catalog/search';
import { CATEGORY_LABEL } from '@/features/studio/pieces';
import styles from './Shop.module.css';
import { useShopQuery } from './use-shop-query';

const SORT_LABEL: Record<Sort, string> = {
  featured: 'Featured',
  new: 'Newest',
  'price-up': 'Price, low to high',
  'price-down': 'Price, high to low',
  name: 'Name',
};

export function Shop() {
  const [query, change] = useShopQuery();
  // Typing stays instant. The address bar and the grid follow.
  const [text, setText] = useState(query.text);
  const settled = useDeferredValue(text);
  const results = useMemo(() => searchProducts(catalog.products, { ...query, text: settled }), [query, settled]);
  const write = (value: string) => {
    setText(value);
    change({ text: value });
  };
  const reset = () => {
    setText('');
    change({ text: '', category: 'all' });
  };

  return (
    <div className={styles.shop}>
      <div className={styles.controls}>
        <div className={styles.search}>
          <SearchBar value={text} onChange={write} label="Search the shop" placeholder="Try “linen”, “lilac” or “runner”" />
        </div>
        <div className={styles.row}>
          <div className={styles.chips} role="group" aria-label="Category">
            <Chip selected={query.category === 'all'} count={catalog.products.length} onClick={() => change({ category: 'all' })}>
              Everything
            </Chip>
            {CATEGORIES.map((c) => (
              <Chip
                key={c}
                selected={query.category === c}
                count={catalog.inCategory(c).length}
                onClick={() => change({ category: c })}
              >
                {CATEGORY_LABEL[c]}
              </Chip>
            ))}
          </div>
          <Select
            label="Sort"
            value={query.sort}
            onChange={(sort) => change({ sort })}
            options={Object.entries(SORT_LABEL).map(([value, label]) => ({ value: value as Sort, label }))}
          />
        </div>
      </div>
      <p className={styles.count} role="status">
        {results.length === 1 ? '1 piece' : `${results.length} pieces`}
        {settled && ` for “${settled}”`}
      </p>
      {results.length > 0 ? (
        <ProductGrid>
          {results.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 4} heading="h2" />
          ))}
        </ProductGrid>
      ) : (
        <EmptyState icon="search" title="Nothing matches that" action={<Button onClick={reset}>Show everything</Button>}>
          Try a fabric, a colour, or a simpler word. You can also clear the filters and start again.
        </EmptyState>
      )}
    </div>
  );
}
