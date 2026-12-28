import { wardrobe } from '@/content';
import { assets } from '@/content/manifest';
import { COMPANIONS } from '@/content/outfits';
import { defaultProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { dress } from '@/domain/styling/outfit';
import type { Subject } from '@/three/scene/framing';

/** Who wears the tee that is being designed. */
export const PROFILE = defaultProfile('man', 'tone-3');

const HUNG: Subject = { x: 0, y: -0.29, width: 0.82, height: 0.84 };
const WORN: Subject = { x: 0, y: 1.24, width: 0.94, height: 1.14 };
export const teeSubject = (worn: boolean): Subject => (worn ? WORN : HUNG);

/** The tee with something under it, so nobody stands there half dressed. */
export const teeOutfit = (tee: Selection): Selection[] => [tee, ...dress(wardrobe, assets, PROFILE, COMPANIONS.tops, ['upper'])];
