import Image from 'next/image';
import Link from 'next/link';
import { Badge, Swatches } from '@/components/ui';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { SaveButton } from '@/features/saved/SaveButton';
import { stillPath } from '@/features/studio/pieces';
import { Price } from './Price';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  product: Product;
  colorway?: Colorway;
  /** Size to save. Defaults to the product's usual one. */
  sizeId?: string;
  priority?: boolean;
  /** One below the heading the card sits under. */
  heading?: 'h2' | 'h3';
}

export function ProductCard({
  product,
  colorway = product.colorways[0]!,
  sizeId,
  priority = false,
  heading: Heading = 'h3',
}: ProductCardProps) {
  const second = product.colorways.find((c) => c.id !== colorway.id);
  const href = `/shop/${product.id}?color=${colorway.id}`;
  return (
    <article className={styles.card}>
      <div className={styles.picture}>
        <Image src={stillPath(product, colorway)} alt="" width={450} height={450} className={styles.first} priority={priority} />
        {second && <Image src={stillPath(product, second)} alt="" width={450} height={450} className={styles.second} />}
        {product.fresh && (
          <span className={styles.badge}>
            <Badge tone="lime">New</Badge>
          </span>
        )}
      </div>
      <div className={styles.text}>
        <Heading>
          <Link href={href}>{product.name}</Link>
        </Heading>
        <p className="numeric">
          <Price price={product.price} brief />
        </p>
        <p className={styles.material}>{product.material}</p>
        <Swatches colors={product.colorways} />
      </div>
      <SaveButton
        ids={{ productId: product.id, colorId: colorway.id, sizeId: sizeId ?? product.defaultSizeId }}
        name={product.name}
        className={styles.save!}
      />
    </article>
  );
}
