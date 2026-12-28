import { hangsByWaist, isFitted } from '@/domain/catalog/kinds';
import type { Product } from '@/domain/catalog/schema';
import type { Subject } from '@/three/scene/framing';

/** How each kind of piece is framed, in metres. */
export function subjectFor(product: Product): Subject {
  const { kind } = product.asset;
  const size = product.sizes.find((s) => s.id === product.defaultSizeId);
  if (isFitted(kind)) {
    const { length = 60, inseam = 0, rise = 0 } = size?.garment ?? {};
    const tall = (hangsByWaist(kind) && inseam > 0 ? inseam + rise : length) / 100 + 0.16;
    return { x: 0, y: 0.11 - tall / 2, width: 0.94, height: tall + 0.16 };
  }
  if (kind === 'shoe') return { x: 0, y: 0.07, width: 0.46, height: 0.32 };
  if (kind === 'bag') return { x: 0, y: -0.29, width: 0.6, height: 0.68 };
  return { x: 0, y: kind === 'eyewear' ? 0 : 0.04, width: 0.36, height: 0.34 };
}
