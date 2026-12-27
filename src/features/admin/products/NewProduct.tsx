'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Breadcrumbs, Button, TextField } from '@/components/ui';
import { products } from '../api';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Panel } from '../parts/Panel';
import { NewColours } from './NewColours';
import { blank, type Fields } from './product-fields';
import { ProductForm } from './ProductForm';
import styles from './products.module.css';
import { toSlug } from './slug';
import { useProductForm } from './use-product-form';

export function NewProduct() {
  const router = useRouter();
  const { part, busy, error, send } = useProductForm(blank, null);
  // Until it is typed by hand, the id follows the name.
  const [own, setOwn] = useState(false);
  const set = (change: Partial<Fields>) =>
    part.set({ ...change, ...(change.name !== undefined && !own && { id: toSlug(change.name) }) });
  const save = () =>
    void send(async (product) => {
      await products.create(product);
      router.push(`/admin/products/${encodeURIComponent(product.id)}`);
    });
  return (
    <form
      className={styles.whole}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Breadcrumbs trail={[{ label: 'Products', href: '/admin/products' }]} here="New product" />
      <PageHead
        title="New product"
        lead="Start with the facts. Pictures and stock come next, and nobody can buy it before there is stock."
      >
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save and add pictures'}
        </Button>
      </PageHead>
      {error && <Failed error={error} />}
      <ProductForm {...part} set={set} priceHint="The same for every size and colour.">
        <NewColours {...part} />
        <Panel title="Web name">
          <TextField
            label="Used in the address of its page"
            value={part.fields.id}
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            hint="Small letters, numbers and dashes. It cannot be changed later."
            error={part.errorFor('id')}
            onChange={(e) => {
              setOwn(e.currentTarget.value !== '');
              part.set({ id: e.currentTarget.value });
            }}
          />
        </Panel>
      </ProductForm>
    </form>
  );
}
