'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Breadcrumbs, Button, Skeleton } from '@/components/ui';
import { wardrobe } from '@/content';
import { products } from '../api';
import { Confirm } from '../../parts/Confirm';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { useAction, useResource } from '../../use-resource';
import { Colours } from './Colours';
import { changesIn, toFields } from './product-draft';
import { ProductForm } from './ProductForm';
import styles from './products.module.css';

export function EditProduct({ id }: { id: string }) {
  const router = useRouter();
  const { data: product, error, reload } = useResource(id, () => products.get(id));
  const [asking, setAsking] = useState(false);
  const removal = useAction();
  const trail = [{ label: 'Products', href: '/admin/service/products' }];

  if (!product)
    return (
      <>
        <Breadcrumbs trail={trail} here={id} />
        {error ? <Failed error={error} onRetry={reload} /> : <Skeleton height={420} />}
      </>
    );

  return (
    <>
      <Breadcrumbs trail={trail} here={product.name} />
      <PageHead title={product.name}>
        <Badge tone={product.is_active ? 'good' : 'plain'}>{product.is_active ? 'In the shop' : 'Hidden'}</Badge>
        <Badge tone={wardrobe.find(product.id) ? 'accent' : 'plain'}>
          {wardrobe.find(product.id) ? 'Has a 3D shape' : 'Pictures only'}
        </Badge>
      </PageHead>
      {error && <Failed error={error} onRetry={reload} />}
      <div className={styles.split}>
        <section className={styles.panel} aria-labelledby="details-title">
          <h2 id="details-title">Details</h2>
          <ProductForm
            start={toFields(product)}
            existing
            action="Save changes"
            onSave={async (draft) => {
              const changes = changesIn(draft, product);
              if (Object.keys(changes).length === 0) return;
              await products.update(product.id, changes);
              reload();
            }}
          />
        </section>
        <div className={styles.stack}>
          <Colours product={product} onChange={reload} />
          <section className={styles.panel} aria-labelledby="delete-title">
            <h2 id="delete-title">Delete this product</h2>
            <p>To take it down for a while, turn off “Show it in the shop” instead. That keeps its pictures.</p>
            <div>
              <Button tone="secondary" size="small" icon="trash" onClick={() => setAsking(true)}>
                Delete product
              </Button>
            </div>
          </section>
        </div>
      </div>
      {asking && (
        <Confirm
          title={`Delete ${product.name}?`}
          action="Delete it"
          busy={removal.busy}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            void removal
              .run(() => products.remove(product.id))
              .then((gone) => (gone ? router.push('/admin/service/products') : setAsking(false)))
          }
        >
          <p>
            This deletes the product, its {product.colourways.length === 1 ? 'colour' : `${product.colourways.length} colours`}{' '}
            and every garment picture. It cannot be undone.
          </p>
        </Confirm>
      )}
      {removal.error && <Failed error={removal.error} />}
    </>
  );
}
