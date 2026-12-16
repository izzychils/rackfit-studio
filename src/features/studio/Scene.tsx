import { useMemo } from 'react';
import { catalog } from '@/content';
import { assets } from '@/content/manifest';
import { companionsFor } from '@/content/outfits';
import { isFitted, placeOf } from '@/domain/catalog/kinds';
import { dress } from '@/domain/styling/outfit';
import { AvatarScene } from '@/features/fitting/scene/AvatarScene';
import { RackScene } from '@/features/rack/scene/RackScene';
import { ShelfScene } from '@/features/rack/scene/ShelfScene';
import { Stage } from '@/three/scene/Stage';
import { isShelved } from './pieces';
import { useSelection, useStudio } from './store';

interface SceneProps {
  still: boolean;
  onTooSlow: () => void;
  onLost: () => void;
}

/** Chooses what stands in front of the camera. Loaded only in the browser. */
export default function Scene({ still, onTooSlow, onLost }: SceneProps) {
  const stage = useStudio((s) => s.stage);
  const category = useStudio((s) => s.category);
  const profile = useStudio((s) => s.profile);
  const compareSizeId = useStudio((s) => s.compareSizeId);
  const selection = useSelection();
  const sizeId = selection?.size.id;
  const kind = selection?.product.asset.kind;
  const sizeIds = useMemo(() => {
    if (!sizeId) return [];
    // Shoes and hats have one authored shape, so there is nothing to compare.
    return kind && isFitted(kind) && compareSizeId ? [sizeId, compareSizeId] : [sizeId];
  }, [sizeId, compareSizeId, kind]);

  const styled = useStudio((s) => s.styled);
  const companions = useMemo(() => {
    if (!selection || !styled) return [];
    const { product } = selection;
    return dress(catalog, assets, profile, companionsFor(product), [placeOf(product.asset.kind)]);
  }, [selection, profile, styled]);

  const fitting = stage === 'fitting' && selection !== null;
  const shelved = isShelved(category);
  const focus = useMemo<[number, number, number]>(() => [0, fitting ? 0.95 : shelved ? 0 : -0.5, 0], [fitting, shelved]);

  return (
    <Stage wall={!fitting} focus={focus} still={still} onTooSlow={onTooSlow} onLost={onLost}>
      {fitting ? (
        <AvatarScene selection={selection} profile={profile} sizeIds={sizeIds} companions={companions} still={still} />
      ) : shelved ? (
        <ShelfScene key={category} category={category} still={still} />
      ) : (
        <RackScene key={category} category={category} still={still} />
      )}
    </Stage>
  );
}
