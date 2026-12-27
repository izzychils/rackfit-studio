import { wardrobe } from '@/content';
import { toApi } from '@/domain/catalog/feed';
import { stillPath } from '@/features/studio/pieces';
import { ApiFailure } from '@/lib/api';
import { colourways, products, type AdminProduct } from '../api';
import { refresh } from '../api/client';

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

async function everyProduct(): Promise<Map<string, AdminProduct>> {
  const found = new Map<string, AdminProduct>();
  for (let page = 1; ; page++) {
    const { items, pages } = await products.list({ page, page_size: 100 });
    for (const p of items) found.set(p.id, p);
    if (page >= pages) return found;
  }
}

/** Signed out, or nothing is answering: the rest would fail the same way. */
const hopeless = (error: unknown): boolean => error instanceof ApiFailure && [0, 401, 503].includes(error.status);

/**
 * Adds the studio's own pieces to the API, with a garment picture for every
 * colour that can be tried on a photo. The API would write over what it already
 * has, so only missing pieces are sent. Running it again after a dropped
 * connection carries on where it stopped.
 */
export async function importPieces(onProgress: (progress: ImportProgress) => void): Promise<ImportResult> {
  const result: ImportResult = { added: 0, pictures: 0, problems: [] };
  // A long run should not start on a token that is about to expire.
  await refresh();
  let known = await everyProduct();
  const missing = wardrobe.products.flatMap((piece, sortOrder) => (known.has(piece.id) ? [] : [{ ...toApi(piece), sortOrder }]));
  if (missing.length > 0) {
    onProgress({ done: 0, total: wardrobe.products.length, now: 'The pieces themselves' });
    result.added = (await products.import(missing)).created.length;
    known = await everyProduct();
  }

  const drawn = wardrobe.products.filter((p) => p.modes.includes('photo'));
  for (const [done, piece] of drawn.entries()) {
    onProgress({ done, total: drawn.length, now: `Pictures of ${piece.name}` });
    const waiting = known.get(piece.id)?.colorways.filter((c) => !c.garmentImageUrl) ?? [];
    const sent = await Promise.allSettled(
      waiting.flatMap(({ id }) => {
        const ours = piece.colorways.find((c) => c.id === id);
        return ours ? [sendPicture(piece.id, id, stillPath(piece, ours))] : [];
      }),
    );
    const failed = sent.flatMap((s) => (s.status === 'rejected' ? [s.reason as unknown] : []));
    result.pictures += sent.length - failed.length;
    if (failed.length === 0) continue;
    const first = failed.find((e) => e instanceof ApiFailure);
    result.problems.push(`${piece.name}: ${first?.message ?? 'its picture could not be read.'}`);
    if (failed.some(hopeless)) break;
  }
  onProgress({ done: drawn.length, total: drawn.length, now: '' });
  return result;
}

async function sendPicture(product: string, colour: string, path: string): Promise<void> {
  const picture = await fetch(path).then((r) => r.blob());
  await colourways.upload(product, colour, 'garment-image', picture, `${product}.${colour}.png`);
}
