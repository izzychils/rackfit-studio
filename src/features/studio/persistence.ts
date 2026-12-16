import { z } from 'zod';
import { catalog } from '@/content';
import { useStudio, type SavedLook } from './store';

const KEY = 'rackfit.saved-look';

const schema = z.object({ productId: z.string(), colorId: z.string(), sizeId: z.string(), savedAt: z.string() });

/** One look, on this device. Nothing about the shopper's body is kept. */
export function loadSavedLook(): SavedLook | null {
  try {
    const parsed = schema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    // The product may have left the catalogue since.
    return parsed.success && catalog.find(parsed.data.productId) ? parsed.data : null;
  } catch {
    return null;
  }
}

export function keepSavedLook(): () => void {
  return useStudio.subscribe((state, before) => {
    if (state.saved === before.saved) return;
    try {
      if (state.saved) localStorage.setItem(KEY, JSON.stringify(state.saved));
      else localStorage.removeItem(KEY);
    } catch {
      // Private browsing can refuse storage. The look still lasts this visit.
    }
  });
}
