import { wardrobe } from '@/content';
import { assets } from '@/content/manifest';
import type { Look } from '@/content/outfits';
import { defaultProfile, type AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { dress } from '@/domain/styling/outfit';

/** The body a look was styled on. */
export const lookProfile = (look: Look): AvatarProfile =>
  defaultProfile(look.preset, look.preset === 'man' ? 'tone-4' : 'tone-2');

/** A look's pieces, in sizes that fit that body. */
export const lookOutfit = (look: Look): Selection[] => dress(wardrobe, assets, lookProfile(look), look.pieces);

export const lookStill = (look: Look): string => `/assets/looks/${look.id}.png`;
