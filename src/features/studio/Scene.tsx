import { useMemo } from 'react';
import { AvatarScene } from '@/features/fitting/AvatarScene';
import { RackScene } from '@/features/rack/RackScene';
import { ShelfScene } from '@/features/rack/ShelfScene';
import { Stage } from '@/features/three/Stage';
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
    const comparable = kind === 'top' || kind === 'trousers';
    return comparable && compareSizeId ? [sizeId, compareSizeId] : [sizeId];
  }, [sizeId, compareSizeId, kind]);

  const fitting = stage === 'fitting' && selection !== null;
  const shelved = isShelved(category);
  const focus = useMemo<[number, number, number]>(() => [0, fitting ? 0.95 : shelved ? 0 : -0.5, 0], [fitting, shelved]);

  return (
    <Stage wall={!fitting && !shelved} focus={focus} onTooSlow={onTooSlow} onLost={onLost}>
      {fitting ? (
        <AvatarScene selection={selection} profile={profile} sizeIds={sizeIds} still={still} />
      ) : shelved ? (
        <ShelfScene key={category} category={category} still={still} />
      ) : (
        <RackScene key={category} category={category} still={still} />
      )}
    </Stage>
  );
}
