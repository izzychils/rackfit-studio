'use client';

import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { Button, ButtonLink, EmptyState } from '@/components/ui';
import styles from './SavedList.module.css';
import { useSavedPieces, useSavedStore } from './store';

export function SavedList() {
  const { pieces, ready } = useSavedPieces();
  const clear = useSavedStore((s) => s.clear);
  if (!ready) return null;
  if (pieces.length === 0)
    return (
      <EmptyState icon="bookmark" title="Nothing saved yet" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
        Press the bookmark on any piece and it will wait for you here, in the colour and size you chose.
      </EmptyState>
    );
  return (
    <div className={styles.list}>
      <div className={styles.head}>
        <p role="status">{pieces.length === 1 ? '1 piece' : `${pieces.length} pieces`}, kept in this browser</p>
        <Button tone="ghost" size="small" icon="trash" onClick={clear}>
          Remove all
        </Button>
      </div>
      <ProductGrid>
        {pieces.map(({ product, colorway, size }) => (
          <ProductCard heading="h2" key={`${product.id}.${colorway.id}`} product={product} colorway={colorway} sizeId={size.id} />
        ))}
      </ProductGrid>
    </div>
  );
}
