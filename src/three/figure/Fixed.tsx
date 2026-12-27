import { useMemo } from 'react';
import { PRESETS, statureOf, type AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { anchorPosition, ATTACHMENTS } from '../garment/anchors';
import { useModel } from '../garment/loader';
import { avatarPath } from './Mannequin';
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
  const scale = PRESETS[profile.presetId].heightCm / PRESETS.man.heightCm;
  const spots = useMemo(() => {
    const widen = (profile.dimensions.shoulder - PRESETS[profile.presetId].range.shoulder[0]) / 200;
    const stature = statureOf(profile);
    return (ATTACHMENTS[selection.product.asset.kind] ?? []).map((a) => {
      const p = anchorPosition(scene, a.anchor);
      const [dx, dy, dz] = a.offset ?? [0, 0, 0];
      // Hands move out with the shoulders.
      const side = a.anchor.startsWith('hand') ? Math.sign(p.x) * widen : 0;
      const y = a.grounded ? p.y : p.y * stature + lift;
      return { ...a, position: [p.x + dx + side, y + dy, p.z + dz] as const };
    });
  }, [scene, selection, profile, lift]);
  return spots.map((spot) => (
    <Attached
      key={spot.anchor}
      selection={selection}
      still={still}
      position={spot.position}
      scale={scale}
      yaw={spot.yaw ?? 0}
      mirrored={spot.mirrored ?? false}
      giveWay={giveWay}
    />
  ));
}
