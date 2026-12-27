import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Section } from '@/components/layout/Section';
import { loadCatalog } from '@/content/live';
import { GoesWith } from '@/features/shop/GoesWith';
import { ProductDetail } from '@/features/shop/ProductDetail';

export async function generateMetadata({ params }: PageProps<'/shop/[id]'>): Promise<Metadata> {
  const [{ id }, catalog] = await Promise.all([params, loadCatalog()]);
  const product = catalog.listed(id);
  return product ? { title: product.name, description: product.summary } : {};
}

export default async function ProductPage({ params, searchParams }: PageProps<'/shop/[id]'>) {
  const [{ id }, { color }, catalog] = await Promise.all([params, searchParams, loadCatalog()]);
  const product = catalog.listed(id);
  if (!product) notFound();
  return (
    <>
      <Section close>
        <ProductDetail key={id} productId={id} {...(typeof color === 'string' && { colorId: color })} />
      </Section>
      <Section>
        <GoesWith product={product} />
      </Section>
    </>
  );
}
