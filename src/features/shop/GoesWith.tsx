import { ProductCard } from '@/components/product/ProductCard';
import { ProductGrid } from '@/components/product/ProductGrid';
import { catalog } from '@/content';
import { companionsFor, LOOKS } from '@/content/outfits';
import type { Product } from '@/domain/catalog/schema';
import styles from './GoesWith.module.css';

/** Pieces styled with this one in a look, topped up from its usual companions. */
function companionsOf(product: Product) {
  const looks = LOOKS.filter((l) => l.pieces.some((p) => p.productId === product.id)).flatMap((l) => l.pieces);
  const seen = new Set([product.id]);
  return [...looks, ...companionsFor(product)]
    .filter(({ productId }) => !seen.has(productId) && seen.add(productId))
    .map((ref) => catalog.resolve(ref))
    .filter((s) => s !== undefined)
    .slice(0, 4);
}

export function GoesWith({ product }: { product: Product }) {
  return (
    <div className={styles.block}>
      <h2 className="display">Goes with</h2>
      <ProductGrid>
        {companionsOf(product).map(({ product: p, colorway }) => (
          <ProductCard key={p.id} product={p} colorway={colorway} />
        ))}
      </ProductGrid>
    </div>
  );
}
