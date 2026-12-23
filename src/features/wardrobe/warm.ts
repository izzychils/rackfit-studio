import { catalog } from '@/content';
import { assets } from '@/content/manifest';
import { defaultProfile } from '@/domain/avatar/profile';
import { previewOf } from '@/domain/catalog/assets';
import { isFitted } from '@/domain/catalog/kinds';
import { suggestCompareSize, useStudio } from '@/features/studio/store';

/** Long enough to tell stopping at a piece from passing over it. */
const DWELL_MS = 80;
const asked = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Starts fetching the shapes a swap would need, while the shopper is still
 * reaching for the piece. The scene then finds them in the browser's cache.
 */
export function warm(productId: string): void {
  clearTimeout(timer);
  timer = setTimeout(() => fetchShapes(productId), DWELL_MS);
}

export const letGo = (): void => clearTimeout(timer);

function fetchShapes(productId: string): void {
  const { stage, room, display, profile, bodyChosen } = useStudio.getState();
  if (stage !== 'fitting' || room !== 'avatar' || display !== '3d') return;
  const selection = catalog.resolve({ productId });
  if (!selection || !isFitted(selection.product.asset.kind)) return;
  const { product, size } = selection;
  // A skirt opens on the woman mannequin unless a body was chosen.
  const body = product.asset.kind === 'skirt' && !bodyChosen ? defaultProfile('woman') : profile;
  for (const sizeId of [size.id, suggestCompareSize(selection)]) {
    const preview = sizeId && previewOf(assets, product, sizeId, body);
    if (!preview || !preview.available || asked.has(preview.asset.path)) continue;
    asked.add(preview.asset.path);
    // If it fails, the scene asks again and says so itself.
    fetch(preview.asset.path).catch(() => asked.delete(preview.asset.path));
  }
}
