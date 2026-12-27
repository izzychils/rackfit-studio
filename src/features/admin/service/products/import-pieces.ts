import { wardrobe } from '@/content';
import type { Product } from '@/domain/catalog/schema';
import { stillPath } from '@/features/studio/pieces';
import { ApiFailure } from '@/lib/api';
import { colourways, PRODUCT_MODES, products, type AdminProduct, type ColourwayDraft, type ProductDraft } from '../api';
import { inOneGo, refresh } from '../api/client';

export interface ImportProgress {
  done: number;
  total: number;
  /** What it is working on. */
  now: string;
}

export interface ImportResult {
  added: number;
  pictures: number;
  problems: string[];
}

/** One of the studio's own pieces, the way the API describes a product. */
export function toDraft(piece: Product, sort_order: number): ProductDraft & { colourways: ColourwayDraft[] } {
  return {
    id: piece.id,
    name: piece.name,
    description: piece.summary,
    category: piece.category,
    // Our prices are samples. The shop keeps calling them that until a real one is set.
    price: null,
    currency: 'NGN',
    sizes: piece.sizes.map((s) => s.label),
    modes: PRODUCT_MODES.filter((m) => piece.modes.includes(m)),
    is_active: true,
    sort_order,
    colourways: piece.colorways.map((c, i) => ({
      id: c.id,
      label: c.label,
      hex_code: c.hex.toUpperCase(),
      available: c.available,
      sort_order: i,
    })),
  };
}

async function everyProduct(): Promise<Map<string, AdminProduct>> {
  const found = new Map<string, AdminProduct>();
  for (let page = 1; ; page++) {
    const { products: list, pagination } = await products.list({ page, page_size: 100 });
    for (const p of list) found.set(p.id, p);
    if (page >= pagination.total_pages) return found;
  }
}

/**
 * Adds the studio's own pieces to the API, with a garment picture for every
 * colour that can be tried on a photo. What is already there is left alone, so
 * running it again after a dropped connection carries on where it stopped.
 */
export const importPieces = (onProgress: (progress: ImportProgress) => void): Promise<ImportResult> =>
  inOneGo(() => addMissing(onProgress));

async function addMissing(onProgress: (progress: ImportProgress) => void): Promise<ImportResult> {
  const result: ImportResult = { added: 0, pictures: 0, problems: [] };
  // A long run should not start on a token that is about to expire.
  await refresh();
  const known = await everyProduct();
  const total = wardrobe.products.length;

  for (const [index, piece] of wardrobe.products.entries()) {
    onProgress({ done: index, total, now: piece.name });
    try {
      let listed = known.get(piece.id);
      if (!listed) {
        listed = await products.create(toDraft(piece, index));
        result.added += 1;
      }
      if (!piece.modes.includes('photo')) continue;
      const missing = listed.colourways.filter((c) => !c.garment_image_url);
      await Promise.all(
        missing.map(async ({ id }) => {
          const ours = piece.colorways.find((c) => c.id === id);
          if (!ours) return;
          const picture = await fetch(stillPath(piece, ours)).then((r) => r.blob());
          await colourways.upload(piece.id, id, picture, `${piece.id}.${id}.png`);
          result.pictures += 1;
        }),
      );
    } catch (error) {
      const failure = error instanceof ApiFailure ? error : null;
      result.problems.push(`${piece.name}: ${failure?.message ?? 'its picture could not be read.'}`);
      // Signed out, or nothing is answering: the rest would fail the same way.
      if (failure && (failure.status === 401 || failure.status === 0 || failure.status === 503)) break;
    }
  }
  onProgress({ done: total, total, now: '' });
  return result;
}
