import Image from 'next/image';
import Link from 'next/link';
import { Badge, Icon, Swatches } from '@/components/ui';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { canBuy } from '@/domain/catalog/stock';
import { SaveButton } from '@/features/saved/SaveButton';
import { pictureOf } from '@/features/studio/pieces';
import { Price } from './Price';
import styles from './ProductCard.module.css';
import { StillImage } from './StillImage';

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
  const front = pictureOf(product.id, colorway.id);
  const other = second && pictureOf(product.id, second.id);
  const gone = !product.colorways.some((c) => product.sizes.some((s) => canBuy(product, c.id, s.id)));
  return (
    <article className={styles.card}>
      <div className={styles.picture}>
        {front ? (
          <StillImage src={front} alt="" size={450} className={styles.first} eager={priority} />
        ) : (
          <Icon name="rack" size={54} />
        )}
        {front && other && <Image src={other} alt="" width={450} height={450} className={styles.second} />}
        {(gone || product.fresh) && (
          <span className={styles.badge}>{gone ? <Badge>Sold out</Badge> : <Badge tone="lime">New</Badge>}</span>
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
