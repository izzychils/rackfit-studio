'use client';

import { useMemo } from 'react';
import { DrawnStage } from '@/components/stage/DrawnStage';
import type { DrawnControls } from '@/components/stage/LiveStage';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { pieceModels } from '@/drawn/describe';
import { subjectFor } from './framing';

interface ProductDrawnProps extends DrawnControls {
  product: Product;
  colorway: Colorway;
}

/** One piece on its own without 3D. It turns when it is dragged. */
export default function ProductDrawn({ product, colorway, ...controls }: ProductDrawnProps) {
  const figures = useMemo(() => [pieceModels(product, colorway)], [product, colorway]);
  const subject = useMemo(() => subjectFor(product), [product]);
  return <DrawnStage figures={figures} subject={subject} {...controls} />;
}
