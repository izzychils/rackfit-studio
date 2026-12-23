import Image from 'next/image';
import { formatPrice } from '@/domain/catalog/price';
import { CATEGORY_LABEL, piecesIn, stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import styles from './ProductGrid.module.css';

/** The same pieces without 3D: less data, no WebGL, no dragging. */
export function ProductGrid() {
  const category = useStudio((s) => s.category);
  const open = useStudio((s) => s.open);
  return (
    <section className={styles.section} aria-labelledby="grid-title">
      <h1 id="grid-title" className="sr-only">
        {CATEGORY_LABEL[category]}
      </h1>
      <ul className={styles.grid}>
        {piecesIn(category).map(({ id, product, colorway }, i) => (
          <li key={id}>
            <button type="button" className={styles.card} onClick={() => open({ productId: product.id, colorId: colorway.id })}>
              <Image
                src={stillPath(product, colorway)}
                alt=""
                width={640}
                height={640}
                sizes="(min-width: 900px) 25vw, 50vw"
                loading={i < 4 ? 'eager' : 'lazy'}
              />
              <span className={styles.name}>{product.name}</span>
              <span className={styles.meta}>
                {colorway.label}, {formatPrice(product.price)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {piecesIn(category).some((p) => p.product.price.placeholder) && (
        <p className={styles.note}>Prices are samples. Nothing here is for sale yet.</p>
      )}
    </section>
  );
}
