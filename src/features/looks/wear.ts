import { wardrobe } from '@/content';
import { assets } from '@/content/manifest';
import type { Look } from '@/content/outfits';
import { PRESETS } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { dress } from '@/domain/styling/outfit';
import { lookProfile } from '@/features/studio/look';
import type { Subject } from '@/three/scene/framing';

/** A look's pieces, in sizes that fit that body. */
export const lookOutfit = (look: Look): Selection[] => dress(wardrobe, assets, lookProfile(look), look.pieces);

/** What the camera keeps in view: all of them, and a little air. */
export function lookSubject({ preset }: Look): Subject {
  const height = PRESETS[preset].heightCm / 100;
  return { x: 0, y: height / 2 + 0.01, width: 0.98, height: height + 0.2 };
}

export const lookStill = (look: Look): string => `/assets/looks/${look.id}.png`;
