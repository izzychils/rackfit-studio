'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ButtonLink, TextField } from '@/components/ui';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Panel } from '../../parts/Panel';
import { productsApi } from '../api';
import { blank, toSlug } from './product-fields';
import { ProductForm } from './ProductForm';
import { useProductForm } from './use-product-form';

export function NewProduct() {
  const router = useRouter();
  const form = useProductForm(blank);
  /** Follows the name until somebody writes their own. */
  const [own, setOwn] = useState<string | null>(null);
  const id = own ?? toSlug(form.fields.name);
  const save = () =>
    void form.run(async () => {
      const body = { ...form.read(id), id };
      await productsApi.create(body);
      router.push(`/admin/products/${id}`);
    });
  return (
    <form
      style={{ display: 'contents' }}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <PageHead title="New product" lead="It starts as a draft. Nobody can see it until you publish it.">
        <ButtonLink href="/admin/products" tone="secondary">
          Cancel
        </ButtonLink>
        <Button type="submit" disabled={form.busy}>
          {form.busy ? 'Saving…' : 'Save as a draft'}
        </Button>
      </PageHead>
      {form.error && <Failed error={form.error} />}
      <ProductForm
        fields={form.fields}
        set={form.set}
        errorFor={form.errorFor}
        priceHint="The same for every size and colour. You can change single ones afterwards."
      />
      <Panel title="Web name">
        <TextField
          label="Used in the address of its page"
          value={id}
          maxLength={60}
          onChange={(e) => setOwn(e.currentTarget.value || null)}
          hint="Small letters, numbers and dashes. It cannot be changed later."
          error={form.errorFor('id')}
        />
      </Panel>
    </form>
  );
}
