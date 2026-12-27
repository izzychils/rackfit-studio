import { z } from 'zod';

export const PRINT_SIDES = ['front', 'back'] as const;
export type PrintSide = (typeof PRINT_SIDES)[number];

const share = z.number().min(-1).max(2);
export const markSchema = z.object({
  kind: z.enum(['text', 'stamp', 'picture']),
  x: share,
  y: share,
  width: z.number().positive().max(2),
  height: z.number().positive().max(2),
  angle: z.number().min(-360).max(360),
  layer: z.number().int().min(0).max(100),
});

/** What to print, and exactly where. A saved design never changes: an edit is a new one. */
export const designDocumentSchema = z.object({
  /** Raised if the printable area is ever measured another way. */
  areaVersion: z.literal(1),
  sides: z
    .partialRecord(z.enum(PRINT_SIDES), z.object({ marks: z.array(markSchema).min(1).max(60), artworkId: z.string().optional() }))
    .refine((s) => Object.keys(s).length > 0, 'Add something to print first.'),
});
export type DesignDocument = z.infer<typeof designDocumentSchema>;

export const saveDesignSchema = z.object({
  productId: z.string().max(80),
  parentId: z.string().max(60).nullable().default(null),
  document: designDocumentSchema,
  /** "I own this or may use it." Nothing is printed without it. */
  mayUse: z.literal(true, 'Tick the box to say you may use this artwork.'),
});
export type SaveDesign = z.input<typeof saveDesignSchema>;

/** What can be printed on a piece, and what it costs. Null for a piece that takes no design. */
export const printingSchema = z
  .object({
    widthCm: z.number(),
    heightCm: z.number(),
    sides: z.array(z.enum(PRINT_SIDES)),
    feeKobo: z.number(),
    days: z.number(),
  })
  .nullable();
export type Printing = NonNullable<z.infer<typeof printingSchema>>;

export const savedDesignSchema = z.object({
  id: z.string(),
  productId: z.string(),
  revision: z.number(),
  feeKobo: z.number(),
  makingDays: z.number(),
  preview: z.string().nullable(),
});
export type SavedDesign = z.infer<typeof savedDesignSchema>;
