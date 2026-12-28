import { useMemo } from 'react';
import type { AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { anchorPosition } from '../garment/anchors';
import { ATTACHMENTS, heldAt, heldScale, stanceOf } from '../garment/attachments';
import { useModel } from '../garment/loader';
import { avatarPath } from './paths';
import { Attached } from './Worn';

interface FixedProps {
  selection: Selection;
  profile: AvatarProfile;
  still: boolean;
  /** Height of the sole the figure stands on, in metres. */
  lift: number;
  giveWay: number;
}

/** Shoes, hats, glasses and bags: one size, held at a point on the body. */
export function Fixed({ selection, profile, still, lift, giveWay }: FixedProps) {
  const { scene } = useModel(avatarPath(profile.presetId));
  const spots = useMemo(() => {
    const stance = stanceOf(profile, lift);
    return (ATTACHMENTS[selection.product.asset.kind] ?? []).map((a) => ({
      ...a,
      position: heldAt(anchorPosition(scene, a.anchor), a, stance),
    }));
  }, [scene, selection, profile, lift]);
  return spots.map((spot) => (
    <Attached
      key={spot.anchor}
      selection={selection}
      still={still}
      position={spot.position}
      scale={heldScale(profile)}
      yaw={spot.yaw ?? 0}
      mirrored={spot.mirrored ?? false}
      giveWay={giveWay}
    />
  ));
}
