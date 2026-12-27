import { z } from 'zod';
import { storedValue } from '@/lib/storage';
import type { Side } from './artboard';

/** One side as Fabric writes it down. Opaque to everything but Fabric. */
export type Sheet = Record<string, unknown>;
export type Sheets = Partial<Record<Side, Sheet>>;

const sheet = z.looseObject({ objects: z.array(z.looseObject({ type: z.string() })) });
/** Also reads what the API sends back, where a side without artwork is null. */
export const sheetsSchema = z
  .object({ front: sheet.nullish(), back: sheet.nullish() })
  .transform(({ front, back }): Sheets => ({ ...(front && { front }), ...(back && { back }) }));

const workSchema = z.object({
  colorId: z.string().nullable(),
  sheets: sheetsSchema,
  title: z.string().default(''),
  description: z.string().default(''),
});
export type Work = z.output<typeof workSchema>;

const NOTHING: Work = { colorId: null, sheets: {}, title: '', description: '' };

/** The unfinished design, kept in this browser so a reload does not lose it. */
export const draft = storedValue<Work>('rackfit.design', workSchema, NOTHING);

/** Changes to a saved design that have not been saved yet. One at a time. */
const editSchema = z.object({ id: z.string(), work: workSchema });
export const unsaved = storedValue<z.output<typeof editSchema> | null>('rackfit.design-edit', editSchema.nullable(), null);

export const isEmpty = (s: Sheet | undefined): boolean => !s || (s.objects as unknown[]).length === 0;
