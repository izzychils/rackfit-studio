import { useMemo } from 'react';
import { wardrobe } from '@/content';
import { assets } from '@/content/manifest';
import { companionsFor } from '@/content/outfits';
import type { Selection } from '@/domain/catalog/catalog';
import { conflictsWith, placeOf, PLACES } from '@/domain/catalog/kinds';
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
      return piece && placeOf(piece);
    });
    return dress(wardrobe, assets, profile, pieces, [placeOf(product)]);
  }, [selection, profile, styled, worn]);
}

/** Only what the shopper put on themselves, without anything the house dressed the mannequin in. */
export function useChosen(): readonly Selection[] {
  const selection = useSelection();
  const worn = useStudio((s) => s.worn);
  return useMemo(() => {
    if (!selection) return NOTHING;
    const place = placeOf(selection.product);
    const gone = [place, ...conflictsWith(place)];
    const others = PLACES.filter((p) => !gone.includes(p)).flatMap((p) => {
      const piece = worn[p];
      return (piece && wardrobe.resolve(piece)) ?? [];
    });
    return [selection, ...others];
  }, [selection, worn]);
}

/** The whole outfit: the piece being tried, then everything around it. */
export function useOutfit(): readonly Selection[] {
  const selection = useSelection();
  const companions = useCompanions();
  return useMemo(() => (selection ? [selection, ...companions] : companions), [selection, companions]);
}
