import { z } from 'zod';
import type { VariantIds } from '@/domain/shop/cart';

export type Wanted = VariantIds & { name: string };

const KEY = 'rackfit.wanted';
const schema = z.array(z.object({ productId: z.string(), colorId: z.string(), sizeId: z.string(), name: z.string() })).max(20);

/** What somebody pressed “Add to cart” on before signing in. It goes in as soon as they have. */
export const waitingPieces = {
  take: (): Wanted[] => {
    try {
      const read = schema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? 'null'));
      sessionStorage.removeItem(KEY);
      return read.data ?? [];
    } catch {
      return [];
    }
  },
  put: (pieces: readonly Wanted[]): void => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(pieces));
    } catch {
      // They press the button again after signing in.
    }
  },
};
