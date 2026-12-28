'use client';

import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import type { StageControls } from '@/components/stage/LiveStage';
import type { Look } from '@/content/outfits';
import { Figure } from '@/three/figure/Figure';
import { figurePaths } from '@/three/figure/paths';
import { Ready } from '@/three/scene/Ready';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';
import { lookProfile } from '@/features/studio/look';
import { lookOutfit, lookSubject } from './wear';

const FOCUS = [0, 0.95, 0] as const;

interface LookSceneProps extends StageControls {
  look: Look;
}

/** One dressed mannequin, turning slowly in moving air. */
export default function LookScene({ look, turn, still, onFail, onReady }: LookSceneProps) {
  const figure = useRef<Group>(null);
  const profile = useMemo(() => lookProfile(look), [look]);
  const outfit = useMemo(() => lookOutfit(look), [look]);
  const paths = useMemo(() => figurePaths(profile, outfit), [profile, outfit]);
  const subject = useMemo(() => lookSubject(look), [look]);
  return (
    <Stage wall={false} focus={FOCUS} still={still} onTooSlow={onFail} onLost={onFail}>
      <ShowCamera subject={subject} target={figure} turn={turn} drift={0.32} still={still} />
      <group ref={figure}>
        <Figure key={look.id} profile={profile} outfit={outfit} still={still} />
      </group>
      <Ready paths={paths} onReady={onReady} />
    </Stage>
  );
}
