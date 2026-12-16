import { displayPath } from '@/content/manifest';
import type { AssetKind } from '@/domain/catalog/schema';
import type { Piece } from '@/features/studio/pieces';
import { useGarment } from '@/three/garment/use-garment';
import { useShownColorway } from './HungGarment';

/** How a single piece stands on a shelf: lift, scale and lean. */
const STANDS: Partial<Record<AssetKind, { lift: number; scale: number; tilt?: number }>> = {
  headwear: { lift: 0.043, scale: 1 },
  eyewear: { lift: 0.03, scale: 1.25 },
  bag: { lift: 0.262, scale: 0.46 },
};

interface ShelvedProps {
  piece: Piece;
  index: number;
  still: boolean;
}

export function Shelved({ piece, index, still }: ShelvedProps) {
  const colorway = useShownColorway(piece, index);
  const { product } = piece;
  const first = useGarment(displayPath(product), product, colorway, { animate: !still, reach: 0 });
  const stand = STANDS[product.asset.kind];
  if (stand) return <primitive object={first} position={[0, stand.lift, 0]} scale={stand.scale} />;
  return (
    <>
      <primitive object={first} position={[0.058, 0, 0.012]} />
      <RightShoe piece={piece} colorway={colorway} still={still} />
    </>
  );
}

/** The left shoe reflected. Three.js flips the winding for negative scales. */
function RightShoe({ piece, colorway, still }: { piece: Piece; colorway: Piece['colorway']; still: boolean }) {
  const shoe = useGarment(displayPath(piece.product), piece.product, colorway, { animate: !still, reach: 0 });
  return <primitive object={shoe} position={[-0.058, 0, -0.028]} scale={[-1, 1, 1]} />;
}
