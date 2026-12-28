'use client';

import { useMemo } from 'react';
import { DrawnStage } from '@/components/stage/DrawnStage';
import type { DrawnControls } from '@/components/stage/LiveStage';
import { figureModels } from '@/drawn/describe';
import { bodyFor, FINDER_SUBJECT, outfitFor } from './body';

interface FinderDrawnProps extends DrawnControls {
  chest: number;
  sizeId: string;
}

/** The jacket on a body with this chest, without 3D. */
export default function FinderDrawn({ chest, sizeId, ...controls }: FinderDrawnProps) {
  const figures = useMemo(() => {
    const profile = bodyFor(chest);
    return [figureModels(profile, outfitFor(profile, sizeId))];
  }, [chest, sizeId]);
  return <DrawnStage figures={figures} subject={FINDER_SUBJECT} grounded {...controls} />;
}
