'use client';

import { useMemo } from 'react';
import { DrawnStage } from '@/components/stage/DrawnStage';
import type { DrawnControls } from '@/components/stage/LiveStage';
import type { Selection } from '@/domain/catalog/catalog';
import { figureModels, pieceModels } from '@/drawn/describe';
import type { Artwork, ArtworkSide } from '@/drawn/types';
import type { Print } from '@/three/shaders/print';
import { ARTBOARD } from './artboard';
import { PROFILE, teeOutfit, teeSubject } from './tee-view';

const NAME = 'tee';

interface DesignDrawnProps extends DrawnControls {
  selection: Selection;
  print: Print;
  /** Changes whenever the artwork does. */
  version: number;
  worn: boolean;
  /** What can be seen, in words. */
  label?: string;
}

/** The printed tee without 3D, with the artwork as it is on the board right now. */
export default function DesignDrawn({ selection, print, version, worn, ...rest }: DesignDrawnProps) {
  const figures = useMemo(
    () => [worn ? figureModels(PROFILE, teeOutfit(selection), NAME) : pieceModels(selection.product, selection.colorway, NAME)],
    [selection, worn],
  );
  // The board draws on the same canvases again and again, so its version says when to look.
  const artwork = useMemo(() => artworkOf(print, version), [print, version]);
  return <DrawnStage figures={figures} subject={teeSubject(worn)} artwork={artwork} grounded={worn} {...rest} />;
}

function artworkOf({ area, front, back }: Print, _version: number): Artwork {
  const { x, y, z, w } = area.value;
  return { name: NAME, area: [x, y, z, w], front: sideOf(front.value?.image), back: sideOf(back.value?.image) };
}

/** Shrunk to about the size it is seen at, because a picture that is read point by point would shimmer. */
function sideOf(canvas: unknown): ArtworkSide | null {
  if (!(canvas instanceof HTMLCanvasElement)) return null;
  const { width, height } = ARTBOARD;
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const context = small.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, 0, 0, width, height);
  return { width, height, pixels: context.getImageData(0, 0, width, height).data as Uint8ClampedArray<ArrayBuffer> };
}
