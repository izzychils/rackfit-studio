import Image from 'next/image';
import Link from 'next/link';
import { Price } from '@/components/product/Price';
import { catalog } from '@/content';
import type { Look } from '@/content/outfits';
import { stillPath } from '@/features/studio/pieces';
import styles from './WornPieces.module.css';

/** What the mannequin has on. Each piece leads to its own page. */
export function WornPieces({ look }: { look: Look }) {
  const worn = look.pieces.flatMap((ref) => catalog.resolve(ref) ?? []);
  if (worn.length === 0) return null;
  return (
    <ul className={styles.worn} aria-label={`Worn in ${look.title}`}>
      {worn.map(({ product, colorway }) => (
        <li key={product.id}>
          <Link href={`/shop/${product.id}?color=${colorway.id}`}>
            <Image src={stillPath(product, colorway)} alt="" width={96} height={96} />
            <span>
              {product.name}
              <small className="numeric">
                <Price price={product.price} brief />
              </small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
