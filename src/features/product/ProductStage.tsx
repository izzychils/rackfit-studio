'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { LiveStage } from '@/components/stage/LiveStage';
import { Icon } from '@/components/ui';
import { catalog } from '@/content';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { pictureOf } from '@/features/studio/pieces';
import styles from './ProductStage.module.css';

const ProductScene = dynamic(() => import('./ProductScene'), { ssr: false });
const ProductDrawn = dynamic(() => import('./ProductDrawn'), { ssr: false });

/** One piece you can turn. The photograph stands in until it is ready, and stays for a piece without a 3D shape. */
export function ProductStage({ product, colorway }: { product: Product; colorway: Colorway }) {
  const src = pictureOf(product.id, colorway.id);
  const picture = src ? (
    <Image src={src} alt={`${product.name} in ${colorway.label}`} width={900} height={900} className={styles.still} priority />
  ) : (
    <Icon name="rack" size={96} />
  );
  if (!catalog.find(product.id)) return <div className={styles.flat}>{picture}</div>;
  return (
    <LiveStage
      className={styles.stage}
      start={product.asset.kind === 'shoe' ? 0.8 : 0.25}
      picture={picture}
      over={(ready) => ready && <p className={styles.hint}>Drag to turn</p>}
      drawn={(controls) => <ProductDrawn product={product} colorway={colorway} {...controls} />}
    >
      {(controls) => <ProductScene product={product} colorway={colorway} {...controls} />}
    </LiveStage>
  );
}
