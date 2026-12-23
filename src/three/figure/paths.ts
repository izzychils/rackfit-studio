import { assets, displayPath } from '@/content/manifest';
import type { AvatarProfile } from '@/domain/avatar/profile';
import { previewOf } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isFitted } from '@/domain/catalog/kinds';
import { avatarPath } from './Mannequin';

/** Every model a dressed figure is made of. */
export function figurePaths(profile: AvatarProfile, outfit: readonly Selection[]): string[] {
  const worn = outfit.flatMap(({ product, size }) => {
    if (!isFitted(product.asset.kind)) return [displayPath(product)];
    const preview = previewOf(assets, product, size.id, profile);
    return preview.available ? [preview.asset.path] : [];
  });
  return [avatarPath(profile.presetId), ...worn];
}
