'use client';

import { useMemo, useRef, type RefObject } from 'react';
import type { Group } from 'three';
import type { Look } from '@/content/outfits';
import { PRESETS } from '@/domain/avatar/profile';
import type { Turn } from '@/hooks/use-drag-turn';
import { Figure } from '@/three/figure/Figure';
import { ShowCamera } from '@/three/scene/ShowCamera';
import { Stage } from '@/three/scene/Stage';
import { lookOutfit, lookProfile } from './wear';

const FOCUS = [0, 0.95, 0] as const;

interface LookSceneProps {
  look: Look;
  turn: RefObject<Turn>;
  still: boolean;
  onFail: () => void;
}

/** One dressed mannequin, turning slowly in moving air. */
export default function LookScene({ look, turn, still, onFail }: LookSceneProps) {
  const figure = useRef<Group>(null);
  const profile = useMemo(() => lookProfile(look), [look]);
  const outfit = useMemo(() => lookOutfit(look), [look]);
  const height = PRESETS[look.preset].heightCm / 100;
  const subject = useMemo(() => ({ x: 0, y: height / 2 + 0.01, width: 0.98, height: height + 0.2 }), [height]);
  return (
    <Stage wall={false} focus={FOCUS} still={still} onTooSlow={onFail} onLost={onFail}>
      <ShowCamera subject={subject} target={figure} turn={turn} drift={0.32} still={still} />
      <group ref={figure}>
        <Figure key={look.id} profile={profile} outfit={outfit} still={still} />
      </group>
    </Stage>
  );
}
