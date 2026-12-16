import { useEffect } from 'react';
import { displayPath } from '@/content/manifest';
import type { Piece } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import type { Garment } from '@/three/garment/garment';
import { useGarment } from '@/three/garment/use-garment';

/** The colour a piece is showing. An open piece wears the one picked in the panel. */
export function useShownColorway({ product, colorway }: Piece, index: number) {
  const colorId = useStudio((s) =>
    s.facing === index && s.selection?.productId === product.id ? s.selection.colorId : colorway.id,
  );
  return product.colorways.find((c) => c.id === colorId) ?? colorway;
}

interface HungGarmentProps {
  piece: Piece;
  index: number;
  still: boolean;
  /** Hands the garment to the scene, which moves its cloth. */
  onReady: (index: number, garment: Garment | null) => void;
}

export function HungGarment({ piece, index, still, onReady }: HungGarmentProps) {
  const colorway = useShownColorway(piece, index);
  const garment = useGarment(displayPath(piece.product), piece.product, colorway, { animate: !still });
  useEffect(() => {
    onReady(index, garment);
    return () => onReady(index, null);
  }, [garment, index, onReady]);
  return <primitive object={garment} />;
}
