import { PropertyBinding, Vector3, type Object3D } from 'three';
import type { AssetKind } from '@/domain/catalog/schema';

/** Fixed points the avatar file carries, for things that are worn but not draped. */
export type AnchorName = 'foot.L' | 'foot.R' | 'hand.L' | 'hand.R' | 'head' | 'neck';

export function anchorPosition(avatar: Object3D, name: AnchorName): Vector3 {
  // The loader strips dots out of names.
  const node = avatar.getObjectByName(PropertyBinding.sanitizeNodeName(`anchor.${name}`));
  if (!node) throw new Error(`The avatar file has no "${name}" anchor. Run npm run assets:bake.`);
  return node.getWorldPosition(new Vector3());
}

interface Attachment {
  anchor: AnchorName;
  offset?: readonly [number, number, number];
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
