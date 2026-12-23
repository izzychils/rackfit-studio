'use client';

import { ButtonLink } from '@/components/ui';
import { catalog } from '@/content';
import { LOOKS } from '@/content/outfits';
import { useStudio } from '@/features/studio/store';
import { lookProfile } from './wear';

/** Takes the whole outfit to the studio, where any piece of it can be swapped. */
export function WearLook({ lookId }: { lookId: string }) {
  const look = LOOKS.find((l) => l.id === lookId)!;
  const first = look.pieces.find((p) => catalog.find(p.productId));
  if (!first) return null;
  const search = new URLSearchParams({
    item: first.productId,
    ...(first.colorId && { color: first.colorId }),
    room: 'avatar',
    vs: 'none',
  });
  return (
    <ButtonLink
      href={`/studio?${search}`}
      icon="figure"
      onClick={() => useStudio.getState().wear(look.pieces, lookProfile(look))}
    >
      Wear it in the studio
    </ButtonLink>
  );
}
