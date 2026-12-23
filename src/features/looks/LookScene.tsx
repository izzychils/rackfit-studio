'use client';

import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import type { StageControls } from '@/components/stage/LiveStage';
import type { Look } from '@/content/outfits';
import { PRESETS } from '@/domain/avatar/profile';
import { Figure } from '@/three/figure/Figure';
import { figurePaths } from '@/three/figure/paths';
import { Ready } from '@/three/scene/Ready';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';
import { lookOutfit, lookProfile } from './wear';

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
  const height = PRESETS[look.preset].heightCm / 100;
  const subject = useMemo(() => ({ x: 0, y: height / 2 + 0.01, width: 0.98, height: height + 0.2 }), [height]);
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
