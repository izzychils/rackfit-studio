'use client';

import { Suspense, useMemo, useRef, type RefObject } from 'react';
import type { Group } from 'three';
import { displayPath } from '@/content/manifest';
import { hangsByWaist, isFitted } from '@/domain/catalog/kinds';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { Hanger } from '@/features/rack/scene/Hanger';
import type { Turn } from '@/hooks/use-drag-turn';
import { useGarment } from '@/three/garment/use-garment';
import type { Subject } from '@/three/scene/framing';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';

interface ProductSceneProps {
  product: Product;
  colorway: Colorway;
  turn: RefObject<Turn>;
  still: boolean;
  onFail: () => void;
}

/** How each kind of piece is framed, in metres. */
function subjectFor(product: Product): Subject {
  const { kind } = product.asset;
  const size = product.sizes.find((s) => s.id === product.defaultSizeId);
  if (isFitted(kind)) {
    const { length = 60, inseam = 0, rise = 0 } = size?.garment ?? {};
    const tall = (hangsByWaist(kind) && inseam > 0 ? inseam + rise : length) / 100 + 0.16;
    return { x: 0, y: 0.11 - tall / 2, width: 0.94, height: tall + 0.16 };
  }
  if (kind === 'shoe') return { x: 0, y: 0.07, width: 0.46, height: 0.32 };
  if (kind === 'bag') return { x: 0, y: -0.29, width: 0.6, height: 0.68 };
  return { x: 0, y: kind === 'eyewear' ? 0 : 0.04, width: 0.36, height: 0.34 };
}

/** One piece on its own, turning slowly. */
export default function ProductScene({ product, colorway, turn, still, onFail }: ProductSceneProps) {
  const group = useRef<Group>(null);
  const subject = useMemo(() => subjectFor(product), [product]);
  const hung = isFitted(product.asset.kind);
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
    </Stage>
  );
}

function Piece({
  product,
  colorway,
  still,
  mirrored = false,
}: Omit<ProductSceneProps, 'turn' | 'onFail'> & { mirrored?: boolean }) {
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
