import { catalog, wardrobe } from '@/content';
import { LOOKS, type Look } from '@/content/outfits';
import { defaultProfile, type AvatarProfile } from '@/domain/avatar/profile';
import { conflictsWith, placeOf, PLACES } from '@/domain/catalog/kinds';
import type { PieceRef, Worn } from '@/domain/styling/outfit';

/**
 * A look from the lookbook, named by an id that never changes. What it is made
 * of is read from the lookbook every time, never from what was worn before.
 */
export const findLook = (id: string | null): Look | undefined => LOOKS.find((l) => l.id === id);

/** The body a look was styled on. */
export const lookProfile = (look: Look): AvatarProfile =>
  defaultProfile(look.preset, look.preset === 'man' ? 'tone-4' : 'tone-2');

/** A look, part by part. The parts it says nothing about are bare, so the house adds nothing to it. */
export function wornAs(look: Look): Worn {
  const worn: Worn = {};
  for (const place of PLACES) worn[place] = null;
  for (const piece of look.pieces) {
    const product = wardrobe.find(piece.productId);
    if (product) worn[placeOf(product)] = piece;
  }
  return worn;
}

const colorOf = (piece: PieceRef) => piece.colorId ?? wardrobe.resolve(piece)?.colorway.id;

/** Whether this is the look: every piece, every colour, and nothing more. Sizes are the shopper's own. */
export function isLook(worn: Worn, look: Look): boolean {
  const wanted = wornAs(look);
  return PLACES.every((place) => {
    const [a, b] = [worn[place], wanted[place]];
    return a && b ? a.productId === b.productId && colorOf(a) === colorOf(b) : !a && !b;
  });
}

/** What stays on when a look is added to an outfit: the parts it leaves free. */
export const staysWith = (mine: Worn, look: Look): PieceRef[] => {
  const wanted = wornAs(look);
  return PLACES.flatMap((place) => {
    const taken = wanted[place] || conflictsWith(place).some((c) => wanted[c]);
    return (!taken && mine[place]) || [];
  });
};

/** A look put on over an outfit. The look wins wherever both have something. */
export function addLook(mine: Worn, look: Look): Worn {
  const kept = staysWith(mine, look);
  const worn = wornAs(look);
  for (const place of PLACES) {
    const piece = mine[place];
    if (piece && kept.includes(piece)) worn[place] = piece;
  }
  return worn;
}

/** The piece the studio opens a look on: the one asked for, or the first that the shop sells in that colour. */
export function leadOf(look: Look, productId?: string | null): PieceRef | undefined {
  const sold = look.pieces.filter((p) => catalog.resolve(p)?.colorway.id === colorOf(p));
  return sold.find((p) => p.productId === productId) ?? sold[0];
}

/** `mine` adds the look to what the shopper has on. Without it the look is all there is. */
export type Keep = 'look' | 'mine';

/** The address that puts a look on. It says which look, so it means the same thing to everybody who opens it. */
export function lookPath(look: Look, keep: Keep = 'look'): string {
  const lead = leadOf(look);
  const search = new URLSearchParams({
    look: look.id,
    ...(keep === 'mine' && { keep }),
    ...(lead && { item: lead.productId, color: colorOf(lead)! }),
    room: 'avatar',
  });
  return `/studio?${search}`;
}
