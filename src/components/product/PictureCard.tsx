import Image from 'next/image';
import Link from 'next/link';
import { Badge, Icon, Swatches } from '@/components/ui';
import type { PicturePiece } from '@/domain/catalog/feed';
import { Price } from './Price';
import styles from './ProductCard.module.css';

/** A card for a piece that has pictures but no 3D shape. */
export function PictureCard({ piece, heading: Heading = 'h3' }: { piece: PicturePiece; heading?: 'h2' | 'h3' }) {
  const picture = piece.colorways.find((c) => c.picture)?.picture;
  const swatches = piece.colorways.flatMap((c) => (c.hex ? [{ id: c.id, label: c.label, hex: c.hex }] : []));
  return (
    <article className={styles.card}>
      <div className={styles.picture}>
        {picture ? (
          <Image src={picture} alt="" width={450} height={450} className={styles.first} />
        ) : (
          <Icon name="rack" size={54} />
        )}
        {piece.colorways.length > 0 && piece.colorways.every((c) => !c.available) && (
          <span className={styles.badge}>
            <Badge>Sold out</Badge>
          </span>
        )}
      </div>
      <div className={styles.text}>
        <Heading>
          <Link href={`/shop/${piece.id}`}>{piece.name}</Link>
        </Heading>
        <p className="numeric">
          <Price price={piece.price} brief />
        </p>
        <p className={styles.material}>{piece.kind ?? 'Photo only'}</p>
        {swatches.length > 0 && <Swatches colors={swatches} />}
      </div>
    </article>
  );
}
