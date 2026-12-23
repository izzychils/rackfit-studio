import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { Shop } from '@/features/shop/Shop';
import { loadCatalog } from '@/server/live-catalogue';

export const metadata: Metadata = { title: 'Shop', description: 'Every top, bottom, shoe and accessory on the rail.' };

/** Reading the address here lets the server send the filtered grid, not a blank page that fills in. */
export default async function ShopPage({ searchParams }: PageProps<'/shop'>) {
  const [catalog] = await Promise.all([loadCatalog(), searchParams]);
  return (
    <>
      <PageHero
        title={
          <>
            Everything <em>on the rail</em>
          </>
        }
        lead={`${catalog.products.length + catalog.extras.length} pieces. Most were cut, sewn and draped in 3D from their own spec sheet, so you can walk around them.`}
      />
      <Section close>
        <Shop />
      </Section>
    </>
  );
}
