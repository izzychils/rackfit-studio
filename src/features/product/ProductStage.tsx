'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState } from 'react';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { stillPath } from '@/features/studio/pieces';
import { useDragTurn } from '@/hooks/use-drag-turn';
import { useInView } from '@/hooks/use-in-view';
import { useMounted } from '@/hooks/use-mounted';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { hasWebGl } from '@/lib/webgl';
import styles from './ProductStage.module.css';

const ProductScene = dynamic(() => import('./ProductScene'), { ssr: false });

/** One piece you can turn. The photograph stands in until 3D is ready. */
export function ProductStage({ product, colorway }: { product: Product; colorway: Colorway }) {
  const box = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const still = useReducedMotion();
  const inView = useInView(box);
  const turn = useDragTurn(box, product.asset.kind === 'shoe' ? 0.8 : 0.25);
  const [failed, setFailed] = useState(false);
  const live = mounted && inView && !failed && hasWebGl();
  return (
    <div ref={box} className={styles.stage} data-live={live}>
      <Image src={stillPath(product, colorway)} alt={`${product.name} in ${colorway.label}`} width={900} height={900} priority />
      {live && (
        <div className={styles.canvas}>
          <ProductScene product={product} colorway={colorway} turn={turn} still={still} onFail={() => setFailed(true)} />
        </div>
      )}
      {live && <p className={styles.hint}>Drag to turn</p>}
    </div>
  );
}
