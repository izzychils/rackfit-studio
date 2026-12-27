'use client';

import { useState } from 'react';
import { Button, ButtonLink, Skeleton } from '@/components/ui';
import type { ProductDetail } from '@/domain/shop/contract';
import { Confirm } from '../../parts/Confirm';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import panel from '../../parts/Panel.module.css';
import { ProductBadge } from '../../parts/StatusBadge';
import { useAction, useResource } from '../../use-resource';
import { productsApi } from '../api';
import { useMay } from '../session';
import { toFields } from './product-fields';
import { ProductForm } from './ProductForm';
import { useProductForm } from './use-product-form';
import { Variants } from './Variants';

export function EditProduct({ id }: { id: string }) {
  const { data, error, reload } = useResource(id, () => productsApi.get(id));
  if (!data)
    return (
      <>
        <PageHead title="Product" />
        {error ? <Failed error={error} onRetry={reload} /> : <Skeleton height={480} />}
      </>
    );
  // A new version starts the form again. Changes to stock and prices do not.
  return <Editor key={data.version} product={data} onChange={reload} />;
}

function Editor({ product, onChange }: { product: ProductDetail; onChange: () => void }) {
  const form = useProductForm(() => toFields(product));
  const may = useMay('catalog.write');
  const { id, version, status, missing } = product;
  const [saved, setSaved] = useState(false);
  const save = () =>
    void form.run(async () => {
      await productsApi.update(id, { ...form.read(), version });
      form.saved();
      setSaved(true);
      onChange();
    });
  return (
    <>
      <form
        style={{ display: 'contents' }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <PageHead title={product.name} lead={<ProductBadge status={status} />}>
          <ButtonLink href="/admin/products" tone="secondary" icon="back">
            All products
          </ButtonLink>
          {may && (
            <Button type="submit" disabled={form.busy || !form.dirty}>
              {form.busy ? 'Saving…' : form.dirty ? 'Save changes' : saved ? 'Saved' : 'Nothing to save'}
            </Button>
          )}
        </PageHead>
        {form.error && <Failed error={form.error} {...(form.error.code === 'CHANGED_MEANWHILE' && { onRetry: onChange })} />}
        {status !== 'published' && missing.length > 0 && (
          <Notice>Before it can be published it still needs {listOf(missing)}.</Notice>
        )}
        {!product.shaped && (
          <Notice>
            This piece has no 3D shape, so the shop shows its picture. It can be bought, but not tried on the mannequin.
          </Notice>
        )}
        <ProductForm
          fields={form.fields}
          set={form.set}
          errorFor={form.errorFor}
          priceHint="For colours and sizes you add now. The ones below keep their own price."
        />
      </form>
      <Variants product={product} onChange={onChange} />
      {may && <Publishing product={product} unsaved={form.dirty} onChange={onChange} />}
    </>
  );
}

const listOf = (things: readonly string[]) =>
  things.length < 2 ? things.join('') : `${things.slice(0, -1).join(', ')} and ${things.at(-1)}`;

/** Draft, in the shop, or put away. Nothing is ever deleted, because old orders point at it. */
function Publishing({ product, unsaved, onChange }: { product: ProductDetail; unsaved: boolean; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  const { id, version, status, missing } = product;
  const move = (next: string) =>
    void run(() => productsApi.setStatus(id, { status: next, version })).then((done) => {
      setAsking(false);
      if (done) onChange();
    });
  return (
    <>
      {error && <Failed error={error} />}
      <div className={panel.row}>
        {unsaved && <p className={panel.quiet}>Save your changes before you publish or archive.</p>}
        {status === 'archived' && (
          <Button tone="secondary" disabled={busy || unsaved} onClick={() => move('draft')}>
            Bring it back as a draft
          </Button>
        )}
        {status !== 'archived' && (
          <Button tone="ghost" disabled={busy || unsaved} onClick={() => setAsking(true)}>
            Archive
          </Button>
        )}
        {status === 'published' && (
          <Button tone="secondary" disabled={busy || unsaved} onClick={() => move('draft')}>
            Take it out of the shop
          </Button>
        )}
        {status === 'draft' && (
          <Button disabled={busy || unsaved || missing.length > 0} onClick={() => move('published')}>
            Publish it
          </Button>
        )}
      </div>
      {asking && (
        <Confirm
          title={`Archive ${product.name}?`}
          action="Archive it"
          busy={busy}
          onClose={() => setAsking(false)}
          onConfirm={() => move('archived')}
        >
          <p>It leaves the shop. Orders that have it stay as they are, and you can bring it back.</p>
        </Confirm>
      )}
    </>
  );
}
