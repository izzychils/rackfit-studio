import type { Selection } from '@/domain/catalog/catalog';
import { toTryOnPiece } from '@/features/photo/piece';
import { PhotoFlow } from '@/features/photo/PhotoFlow';
import styles from './ProductDetail.module.css';

/** Photo try-on right on the page, for a piece the studio cannot show. */
export function PhotoHere({ selection }: { selection: Selection }) {
  const piece = toTryOnPiece(selection);
  return (
    <section className={styles.photo} aria-labelledby="photo-title">
      <h2 id="photo-title">See it on you</h2>
      <PhotoFlow key={piece.variantId} piece={piece} />
    </section>
  );
}
