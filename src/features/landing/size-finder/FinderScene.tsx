'use client';

import { useMemo, useRef, useState } from 'react';
import type { Group } from 'three';
import type { StageControls } from '@/components/stage/LiveStage';
import { Figure } from '@/three/figure/Figure';
import { figurePaths } from '@/three/figure/paths';
import { Ready } from '@/three/scene/Ready';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';
import { bodyFor, outfitFor } from './body';

const FOCUS = [0, 1.1, 0] as const;
/** From just over the head to the knee. The jacket is the subject. */
const SUBJECT = { x: 0, y: 1.16, width: 0.98, height: 1.4 };

interface FinderSceneProps extends StageControls {
  chest: number;
  sizeId: string;
}

/** The jacket, in one size, on a body with this chest. */
export default function FinderScene({ chest, sizeId, turn, still, onFail, onReady }: FinderSceneProps) {
  const figure = useRef<Group>(null);
  const profile = useMemo(() => bodyFor(chest), [chest]);
  const outfit = useMemo(() => outfitFor(profile, sizeId), [profile, sizeId]);
  // Only what it opens in. Later changes arrive while the scene is already up.
  const [first] = useState(() => figurePaths(profile, outfit));
  return (
    <Stage wall={false} focus={FOCUS} still={still} onTooSlow={onFail} onLost={onFail}>
      <ShowCamera subject={SUBJECT} target={figure} turn={turn} drift={0.24} still={still} />
      <group ref={figure}>
        <Figure profile={profile} outfit={outfit} still={still} />
      </group>
      <Ready paths={first} onReady={onReady} />
    </Stage>
  );
}
