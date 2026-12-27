'use client';

import { useRouter } from 'next/navigation';
import { Breadcrumbs } from '@/components/ui';
import { products } from '../api';
import { PageHead } from '../../parts/PageHead';
import { BLANK } from './product-draft';
import { ProductForm } from './ProductForm';
import styles from './products.module.css';

export function NewProduct() {
  const router = useRouter();
  return (
    <>
      <Breadcrumbs trail={[{ label: 'Products', href: '/admin/service/products' }]} here="New product" />
      <PageHead title="New product" lead="Start with the facts. Colours and pictures come next, once it is saved." />
      <section className={styles.panel}>
        <ProductForm
          start={BLANK}
          existing={false}
          action="Save and add colours"
          onSave={async (draft) => {
            const { id } = await products.create(draft);
            router.push(`/admin/service/products/${encodeURIComponent(id)}`);
          }}
        />
      </section>
    </>
  );
}
