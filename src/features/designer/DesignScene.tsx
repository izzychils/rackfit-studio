'use client';

import { useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Group } from 'three';
import { displayPath } from '@/content/manifest';
import type { Selection } from '@/domain/catalog/catalog';
import { Hanger } from '@/features/rack/scene/Hanger';
import type { Turn } from '@/hooks/use-drag-turn';
import { Figure } from '@/three/figure/Figure';
import { useGarment } from '@/three/garment/use-garment';
import { Ready } from '@/three/scene/Ready';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';
import type { Print } from '@/three/shaders/print';
import { PROFILE, teeOutfit, teeSubject } from './tee-view';

interface DesignSceneProps {
  selection: Selection;
  print: Print;
  /** Changes whenever the artwork does, to ask for a new frame. */
  version: number;
  worn: boolean;
  turn: RefObject<Turn>;
  still: boolean;
  onReady: () => void;
  onFail: () => void;
}

export default function DesignScene({ selection, print, version, worn, turn, still, onReady, onFail }: DesignSceneProps) {
  const group = useRef<Group>(null);
  const outfit = useMemo(() => teeOutfit(selection), [selection]);
  const focus = useMemo(() => [0, worn ? 1.2 : -0.3, 0] as const, [worn]);
  return (
    <Stage wall={false} focus={focus} still={still} onTooSlow={onFail} onLost={onFail}>
      <ShowCamera subject={teeSubject(worn)} target={group} turn={turn} drift={0} still={still} />
      <Refresh version={version} />
      <Ready paths={[displayPath(selection.product)]} onReady={onReady} />
      <group ref={group}>
        {worn ? (
          <Figure profile={PROFILE} outfit={outfit} still={still} print={print} />
        ) : (
          <>
            <Hanger product={selection.product} />
            <Suspense fallback={null}>
              <HungTee selection={selection} print={print} still={still} />
            </Suspense>
          </>
        )}
      </group>
    </Stage>
  );
}

function Refresh({ version }: { version: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [version, invalidate]);
  return null;
}

function HungTee({ selection: { product, colorway }, print, still }: { selection: Selection; print: Print; still: boolean }) {
  return <primitive object={useGarment(displayPath(product), product, colorway, { animate: !still, print })} />;
}
