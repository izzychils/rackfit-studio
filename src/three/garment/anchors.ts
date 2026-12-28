import { PropertyBinding, Vector3, type Object3D } from 'three';
import type { AnchorName, Point } from './attachments';

export function anchorPosition(avatar: Object3D, name: AnchorName): Point {
  // The loader strips dots out of names.
  const node = avatar.getObjectByName(PropertyBinding.sanitizeNodeName(`anchor.${name}`));
  if (!node) throw new Error(`The avatar file has no "${name}" anchor. Run npm run assets:bake.`);
  const { x, y, z } = node.getWorldPosition(new Vector3());
  return [x, y, z];
}
