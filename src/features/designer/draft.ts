import { z } from 'zod';
import { storedValue } from '@/lib/storage';
import type { Side } from './artboard';

/** One side as Fabric writes it down. Opaque to everything but Fabric. */
export type Sheet = Record<string, unknown>;
export type Sheets = Partial<Record<Side, Sheet>>;

const sheet = z.looseObject({ objects: z.array(z.looseObject({ type: z.string() })) });
const draftSchema = z.object({
  colorId: z.string().nullable(),
  sheets: z.object({ front: sheet, back: sheet }).partial(),
});

/** The unfinished design, kept in this browser so a reload does not lose it. */
export const draft = storedValue<{ colorId: string | null; sheets: Sheets }>(
  'rackfit.design',
  draftSchema as z.ZodType<{ colorId: string | null; sheets: Sheets }>,
  { colorId: null, sheets: {} },
);

export const isEmpty = (s: Sheet | undefined): boolean => !s || (s.objects as unknown[]).length === 0;
