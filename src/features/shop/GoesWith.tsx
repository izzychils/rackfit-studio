import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { catalog } from '@/content';
import { companionsFor, LOOKS } from '@/content/outfits';
import type { Selection } from '@/domain/catalog/catalog';
import { placeOf } from '@/domain/catalog/kinds';
import type { Product } from '@/domain/catalog/schema';
import styles from './GoesWith.module.css';

/** One full row. */
const COUNT = 4;

/**
 * Pieces styled with this one in a look, then its usual companions, then
 * favourites worn somewhere else on the body, until the row is full.
 */
function companionsOf(product: Product): Selection[] {
  const looks = LOOKS.filter((l) => l.pieces.some((p) => p.productId === product.id)).flatMap((l) => l.pieces);
  const others = catalog.products
    .filter((p) => placeOf(p.asset.kind) !== placeOf(product.asset.kind))
    .sort((a, b) => Number(b.hero) - Number(a.hero))
    .map((p) => ({ productId: p.id }));
  const seen = new Set([product.id]);
  return [...looks, ...companionsFor(product), ...others]
    .filter(({ productId }) => !seen.has(productId) && seen.add(productId))
    .map((ref) => catalog.resolve(ref))
    .filter((s) => s !== undefined)
    .slice(0, COUNT);
}

export function GoesWith({ product }: { product: Product }) {
  const companions = companionsOf(product);
  if (companions.length === 0) return null;
  return (
    <div className={styles.block}>
      <h2 className="display">Goes with</h2>
      <ProductGrid>
        {companions.map(({ product: p, colorway }) => (
          <ProductCard key={p.id} product={p} colorway={colorway} />
        ))}
      </ProductGrid>
    </div>
  );
}
