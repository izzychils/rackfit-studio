'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Breadcrumbs, Button, Skeleton } from '@/components/ui';
import { wardrobe } from '@/content';
import { formatPrice } from '@/domain/catalog/price';
import { products, type AdminProduct } from '../api';
import { Confirm } from '../parts/Confirm';
import { Failed, Notice } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { useAction, useResource } from '../use-resource';
import { Colours } from './Colours';
import { isPriced, toFields } from './product-fields';
import { ProductForm } from './ProductForm';
import styles from './products.module.css';
import { changesIn } from './read-fields';
import { StockPanel } from './StockPanel';
import { useProductForm } from './use-product-form';

export function EditProduct({ id }: { id: string }) {
  const { data: product, error, reload } = useResource(id, () => products.get(id));
  const [saved, setSaved] = useState(false);
  const trail = [{ label: 'Products', href: '/admin/products' }];
  if (!product)
    return (
      <>
        <Breadcrumbs trail={trail} here={id} />
        {error ? <Failed error={error} onRetry={reload} /> : <Skeleton height={420} />}
      </>
    );
  const shaped = wardrobe.find(product.id) !== undefined;
  // Colours are saved one at a time. That must not throw away what is typed in the form.
  const { colorways: _colorways, ...facts } = product;
  return (
    <>
      <Breadcrumbs trail={trail} here={product.name} />
      <PageHead title={product.name}>
        <Badge tone={product.isActive ? 'good' : 'plain'}>{product.isActive ? 'In the shop' : 'Hidden'}</Badge>
        <Badge tone={shaped ? 'accent' : 'plain'}>{shaped ? 'Has a 3D shape' : 'Pictures only'}</Badge>
      </PageHead>
      {error && <Failed error={error} onRetry={reload} />}
      {!isPriced(product.price) && (
        <Notice>
          It shows a sample price of {formatPrice(product.price)}. Nobody can buy it before you set a price in naira.
        </Notice>
      )}
      <StockPanel product={product} />
      <div className={panel.split}>
        <Details
          key={JSON.stringify(facts)}
          product={product}
          saved={saved}
          onSaved={() => {
            setSaved(true);
            reload();
          }}
        />
        <div className={panel.stack}>
          <Colours product={product} shaped={shaped} onChange={reload} />
          <Removal product={product} />
        </div>
      </div>
    </>
  );
}

function Details({ product, saved, onSaved }: { product: AdminProduct; saved: boolean; onSaved: () => void }) {
  const { part, busy, dirty, error, send } = useProductForm(() => toFields(product), product);
  const save = () =>
    void send(async (draft) => {
      const changes = changesIn(draft, product);
      if (Object.keys(changes).length > 0) await products.update(product.id, changes);
    }).then((done) => done && onSaved());
  return (
    <form
      className={panel.stack}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <ProductForm {...part} priceHint={isPriced(product.price) ? 'The same for every size and colour.' : 'Not set yet.'} />
      <div className={styles.save}>
        {error && <Failed error={error} />}
        {saved && !dirty && !error && <Notice tone="good">Saved. The shop shows it within a minute.</Notice>}
        <Button type="submit" disabled={busy || !dirty}>
          {busy ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}

function Removal({ product }: { product: AdminProduct }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  const { length } = product.colorways;
  const remove = () =>
    void run(() => products.remove(product.id)).then((gone) => (gone ? router.push('/admin/products') : setAsking(false)));
  return (
    <Panel
      title="Delete this product"
      lead="To take it down for a while, turn off “Show it in the shop” instead. That keeps its pictures and stock."
    >
      {error && <Failed error={error} />}
      <div>
        <Button tone="secondary" size="small" icon="trash" onClick={() => setAsking(true)}>
          Delete product
        </Button>
      </div>
      {asking && (
        <Confirm
          title={`Delete ${product.name}?`}
          action="Delete it"
          busy={busy}
          onClose={() => setAsking(false)}
          onConfirm={remove}
        >
          <p>
            This deletes the product, its {length === 1 ? 'colour' : `${length} colours`} and all their pictures. It cannot be
            undone.
          </p>
        </Confirm>
      )}
    </Panel>
  );
}
