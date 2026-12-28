'use client';

import { useMemo } from 'react';
import { DrawnStage } from '@/components/stage/DrawnStage';
import type { DrawnControls } from '@/components/stage/LiveStage';
import type { Look } from '@/content/outfits';
import { figureModels } from '@/drawn/describe';
import { lookProfile } from '@/features/studio/look';
import { lookOutfit, lookSubject } from './wear';

/** The same look without 3D. It turns when it is dragged. */
export default function LookDrawn({ look, ...controls }: DrawnControls & { look: Look }) {
  const figures = useMemo(() => [figureModels(lookProfile(look), lookOutfit(look))], [look]);
  const subject = useMemo(() => lookSubject(look), [look]);
  return <DrawnStage figures={figures} subject={subject} grounded {...controls} />;
}
