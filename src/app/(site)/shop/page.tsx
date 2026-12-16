import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { catalog } from '@/content';
import { Shop } from '@/features/shop/Shop';

export const metadata: Metadata = { title: 'Shop', description: 'Every top, bottom, shoe and accessory on the rail.' };

/** Reading the address here lets the server send the filtered grid, not a blank page that fills in. */
export default async function ShopPage({ searchParams }: PageProps<'/shop'>) {
  await searchParams;
  return (
    <>
      <PageHero
        title={
          <>
            Everything <em>on the rail</em>
          </>
        }
        lead={`${catalog.products.length} pieces. Each one was cut, sewn and draped in 3D from its own spec sheet, so you can walk around it.`}
      />
      <Section close>
        <Shop />
      </Section>
    </>
  );
}
