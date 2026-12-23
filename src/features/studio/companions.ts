import { useMemo } from 'react';
import { wardrobe } from '@/content';
import { assets } from '@/content/manifest';
import { companionsFor } from '@/content/outfits';
import type { Selection } from '@/domain/catalog/catalog';
import { placeOf } from '@/domain/catalog/kinds';
import { dress, wearing } from '@/domain/styling/outfit';
import { useSelection, useStudio } from './store';

const NOTHING: readonly Selection[] = [];

/** Everything the avatar wears besides the piece being tried, in sizes for this body. */
export function useCompanions(): readonly Selection[] {
  const selection = useSelection();
  const profile = useStudio((s) => s.profile);
  const styled = useStudio((s) => s.styled);
  const worn = useStudio((s) => s.worn);
  return useMemo(() => {
    if (!selection || !styled) return NOTHING;
    const { product } = selection;
    const pieces = wearing(worn, companionsFor(product), (id) => {
      const piece = wardrobe.find(id);
      return piece && placeOf(piece.asset.kind);
    });
    return dress(wardrobe, assets, profile, pieces, [placeOf(product.asset.kind)]);
  }, [selection, profile, styled, worn]);
}
