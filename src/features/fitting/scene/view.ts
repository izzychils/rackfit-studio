import { useMemo } from 'react';
import { catalog } from '@/content';
import { PRESETS, statureOf, type AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { isSmall } from '@/domain/catalog/kinds';
import type { AssetKind } from '@/domain/catalog/schema';
import { useTurntable } from '@/features/studio/turntable';
import type { Subject } from '@/three/scene/framing';

/** What the camera keeps in view for each kind of piece. */
function subjectFor(kind: AssetKind, height: number, close: boolean): Subject {
  if (close && kind === 'shoe') return { x: 0, y: 0.12, width: 0.66, height: 0.42 };
  if (close && isSmall(kind)) return { x: 0, y: height - 0.18, width: 0.62, height: 0.6 };
  // Headroom for the size label, and floor for the turn buttons.
  return { x: 0, y: height / 2 - 0.01, width: 1, height: height + 0.34 };
}

/** Where the camera stands in the fitting room. */
export function useRoomView(profile: AvatarProfile, kind: AssetKind): { subject: Subject; tilt: number } {
  const close = useTurntable((s) => s.close);
  const height = (PRESETS[profile.presetId].heightCm / 100) * statureOf(profile);
  return useMemo(
    () => ({
      subject: subjectFor(kind, height, close),
      // Shoes are looked down on a little, the way you see your own.
      tilt: kind === 'shoe' && close ? 0.32 : 0,
    }),
    [kind, height, close],
  );
}

/** One whole outfit for each size being looked at. */
export function useOutfits(
  selection: Selection,
  sizeIds: readonly string[],
  companions: readonly Selection[],
): readonly (readonly Selection[])[] {
  return useMemo(() => sizeIds.map((id) => [sized(selection, id), ...companions]), [sizeIds, selection, companions]);
}

function sized(selection: Selection, sizeId: string): Selection {
  const { product, colorway } = selection;
  return catalog.resolve({ productId: product.id, colorId: colorway.id, sizeId }) ?? selection;
}
