import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useRef, useState } from 'react';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { stillPath } from '@/features/studio/pieces';
import { TURNTABLE, useDragTurntable } from '@/features/studio/turntable';
import styles from './FlatPiece.module.css';

const ProductDrawn = dynamic(() => import('./ProductDrawn'), { ssr: false });

/** One piece in the list view. It starts as its photograph, and can be turned as soon as it is drawn. */
export function FlatPiece({ product, colorway }: { product: Product; colorway: Colorway }) {
  const box = useRef<HTMLDivElement>(null);
  useDragTurntable(box);
  const [state, setState] = useState<'picture' | 'drawn' | 'failed'>('picture');
  const onReady = useCallback(() => setState('drawn'), []);
  const onFail = useCallback(() => setState('failed'), []);
  return (
    <div ref={box} className={styles.box} data-drawn={state === 'drawn'}>
      <Image
        src={stillPath(product, colorway)}
        alt={`${product.name} in ${colorway.label}`}
        width={900}
        height={900}
        sizes="(min-width: 900px) 55vw, 100vw"
        loading="eager"
      />
      {state !== 'failed' && (
        <div className={styles.drawn}>
          <ProductDrawn product={product} colorway={colorway} angle={TURNTABLE} onReady={onReady} onFail={onFail} />
        </div>
      )}
      {state === 'drawn' && <p className={styles.hint}>Drag to turn</p>}
    </div>
  );
}
