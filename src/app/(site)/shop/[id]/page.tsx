import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Section } from '@/components/layout/Section';
import { catalog } from '@/content';
import { GoesWith } from '@/features/shop/GoesWith';
import { ProductDetail } from '@/features/shop/ProductDetail';

export const generateStaticParams = () => catalog.products.map(({ id }) => ({ id }));

export async function generateMetadata({ params }: PageProps<'/shop/[id]'>): Promise<Metadata> {
  const product = catalog.find((await params).id);
  return product ? { title: product.name, description: product.summary } : {};
}

export default async function ProductPage({ params, searchParams }: PageProps<'/shop/[id]'>) {
  const [{ id }, { color }] = await Promise.all([params, searchParams]);
  const product = catalog.find(id);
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
