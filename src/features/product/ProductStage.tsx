'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { LiveStage } from '@/components/stage/LiveStage';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { stillPath } from '@/features/studio/pieces';
import styles from './ProductStage.module.css';

const ProductScene = dynamic(() => import('./ProductScene'), { ssr: false });

/** One piece you can turn. The photograph stands in until 3D is ready. */
export function ProductStage({ product, colorway }: { product: Product; colorway: Colorway }) {
  return (
    <LiveStage
      className={styles.stage}
      start={product.asset.kind === 'shoe' ? 0.8 : 0.25}
      picture={
        <Image
          src={stillPath(product, colorway)}
          alt={`${product.name} in ${colorway.label}`}
          width={900}
          height={900}
          className={styles.still}
          priority
        />
      }
      over={(ready) => ready && <p className={styles.hint}>Drag to turn</p>}
    >
      {(controls) => <ProductScene product={product} colorway={colorway} {...controls} />}
    </LiveStage>
  );
}
