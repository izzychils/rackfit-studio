'use client';

import { Suspense, useMemo, useRef } from 'react';
import type { Group } from 'three';
import type { StageControls } from '@/components/stage/LiveStage';
import { displayPath } from '@/content/manifest';
import { isFitted } from '@/domain/catalog/kinds';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { Hanger } from '@/features/rack/scene/Hanger';
import { useGarment } from '@/three/garment/use-garment';
import { Ready } from '@/three/scene/Ready';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';
import { subjectFor } from './framing';

interface ProductSceneProps extends StageControls {
  product: Product;
  colorway: Colorway;
}

/** One piece on its own, turning slowly. */
export default function ProductScene({ product, colorway, turn, still, onFail, onReady }: ProductSceneProps) {
  const group = useRef<Group>(null);
  const subject = useMemo(() => subjectFor(product), [product]);
  const hung = isFitted(product.asset.kind);
  const paths = useMemo(() => [displayPath(product)], [product]);
  const focus = useMemo(() => [0, subject.y, 0] as const, [subject]);
  return (
    <Stage wall={false} focus={focus} still={still} onTooSlow={onFail} onLost={onFail}>
      <ShowCamera subject={subject} target={group} turn={turn} drift={hung ? 0.28 : 0.4} still={still} />
      <group ref={group}>
        {hung && <Hanger product={product} />}
        <Suspense fallback={null}>
          <Piece product={product} colorway={colorway} still={still} />
          {product.asset.kind === 'shoe' && <Piece product={product} colorway={colorway} still={still} mirrored />}
        </Suspense>
      </group>
      <Ready paths={paths} onReady={onReady} />
    </Stage>
  );
}

function Piece({
  product,
  colorway,
  still,
  mirrored = false,
}: Pick<ProductSceneProps, 'product' | 'colorway' | 'still'> & { mirrored?: boolean }) {
  const garment = useGarment(displayPath(product), product, colorway, { animate: !still });
  const shoe = product.asset.kind === 'shoe';
  return (
    <primitive
      object={garment}
      position={shoe ? [mirrored ? -0.062 : 0.062, 0, mirrored ? -0.02 : 0.02] : [0, 0, 0]}
      scale={[mirrored ? -1 : 1, 1, 1]}
    />
  );
}
