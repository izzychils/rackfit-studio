import { PRESETS, statureOf, type AvatarProfile } from '@/domain/avatar/profile';
import type { AssetKind } from '@/domain/catalog/schema';

/** Fixed points the avatar file carries, for things that are worn but not draped. */
export type AnchorName = 'foot.L' | 'foot.R' | 'hand.L' | 'hand.R' | 'head' | 'neck';
export type Point = readonly [x: number, y: number, z: number];

export interface Attachment {
  anchor: AnchorName;
  offset?: Point;
  yaw?: number;
  mirrored?: boolean;
  /** Stays on the floor when shoes lift the body. */
  grounded?: boolean;
}

/** Where pieces without fitted geometry go. A pair has two entries. */
export const ATTACHMENTS: Partial<Record<AssetKind, readonly Attachment[]>> = {
  shoe: [
    { anchor: 'foot.L', grounded: true },
    { anchor: 'foot.R', grounded: true, mirrored: true },
  ],
  headwear: [{ anchor: 'head' }],
  eyewear: [{ anchor: 'head' }],
  // Handles sit in the curl of the fingers, with the bag side-on to the leg.
  bag: [{ anchor: 'hand.L', offset: [0.008, 0.055, 0.004], yaw: Math.PI / 2 }],
};

/** What moves an anchor away from where the file has it. */
export interface Stance {
  /** How far each hand moves out with the shoulders, in metres. */
  widen: number;
  stature: number;
  /** Height of the sole the figure stands on, in metres. */
  lift: number;
}

export const stanceOf = (profile: AvatarProfile, lift: number): Stance => ({
  widen: (profile.dimensions.shoulder - PRESETS[profile.presetId].range.shoulder[0]) / 200,
  stature: statureOf(profile),
  lift,
});

/** Pieces that are held are modelled for the man, and a little smaller on anybody shorter. */
export const heldScale = ({ presetId }: AvatarProfile): number => PRESETS[presetId].heightCm / PRESETS.man.heightCm;

/** Where a piece is held on this body, given where its anchor is in the file. */
export function heldAt([x, y, z]: Point, { anchor, offset = [0, 0, 0], grounded }: Attachment, stance: Stance): Point {
  const side = anchor.startsWith('hand') ? Math.sign(x) * stance.widen : 0;
  const height = grounded ? y : y * stance.stature + stance.lift;
  return [x + offset[0] + side, height + offset[1], z + offset[2]];
}
