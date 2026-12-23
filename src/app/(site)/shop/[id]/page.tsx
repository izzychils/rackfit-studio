import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Section } from '@/components/layout/Section';
import { GoesWith } from '@/features/shop/GoesWith';
import { PictureDetail } from '@/features/shop/PictureDetail';
import { ProductDetail } from '@/features/shop/ProductDetail';
import { loadCatalog } from '@/server/live-catalogue';

export async function generateMetadata({ params }: PageProps<'/shop/[id]'>): Promise<Metadata> {
  const [{ id }, catalog] = await Promise.all([params, loadCatalog()]);
  const product = catalog.find(id) ?? catalog.findExtra(id);
  return product ? { title: product.name, ...(product.summary && { description: product.summary }) } : {};
}

export default async function ProductPage({ params, searchParams }: PageProps<'/shop/[id]'>) {
  const [{ id }, { color }, catalog] = await Promise.all([params, searchParams, loadCatalog()]);
  const chosen = typeof color === 'string' && { colorId: color };
  const product = catalog.find(id);
  if (!product) {
    if (!catalog.findExtra(id)) notFound();
    return (
      <Section close>
        <PictureDetail key={id} id={id} {...chosen} />
      </Section>
    );
  }
  return (
    <>
      <Section close>
        <ProductDetail key={id} productId={id} {...chosen} />
      </Section>
      <Section>
        <GoesWith product={product} />
      </Section>
    </>
  );
}
