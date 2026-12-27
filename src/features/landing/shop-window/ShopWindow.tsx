import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '@/components/motion/Reveal';
import { ProductCard } from '@/components/product/ProductCard';
import { CATEGORIES, type Product } from '@/domain/catalog/schema';
import { CATEGORY_LABEL, stillPath } from '@/features/studio/pieces';
import styles from './ShopWindow.module.css';

/** A face for each category, if the shop still has it. */
const FACE: Record<(typeof CATEGORIES)[number], { id: string; tone: string }> = {
  tops: { id: 'dock-hoodie', tone: '#e3dcf1' },
  bottoms: { id: 'canyon-cord', tone: '#f0ded1' },
  'one-piece': { id: 'harbour-shirt-dress', tone: '#dbe4ee' },
  outerwear: { id: 'halo-bomber', tone: '#e6dff2' },
  shoes: { id: 'court-high', tone: '#d9e6de' },
  accessories: { id: 'market-tote', tone: '#dfe0e8' },
};
const SHOWN = 4;

/** Ways into the shop: by category, then the newest pieces. */
export function ShopWindow({ products }: { products: readonly Product[] }) {
  const groups = CATEGORIES.map((id) => ({ id, pieces: products.filter((p) => p.category === id) })).filter(
    (g) => g.pieces.length > 0,
  );
  // One from each category first, so the row is not four jackets.
  const fresh = groups.flatMap((g) => g.pieces.find((p) => p.fresh) ?? []);
  const shown = [...fresh, ...products.filter((p) => !fresh.includes(p))].slice(0, SHOWN);
  return (
    <>
      <ul className={styles.categories}>
        {groups.map(({ id, pieces }) => {
          const face = pieces.find((p) => p.id === FACE[id].id) ?? pieces[0]!;
          return (
            <li key={id} style={{ background: FACE[id].tone }}>
              <Image src={stillPath(face, face.colorways[0]!)} alt="" width={260} height={260} />
              <Link href={`/shop?category=${id}`}>
                {CATEGORY_LABEL[id]}
                <small>{pieces.length === 1 ? '1 piece' : `${pieces.length} pieces`}</small>
              </Link>
            </li>
          );
        })}
      </ul>
      <Reveal each="article" className={styles.products}>
        {shown.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </Reveal>
    </>
  );
}
