import { z } from 'zod';

const pieceSchema = z.object({
  productId: z.string().max(80),
  colorId: z.string().max(80).optional(),
  sizeId: z.string().max(40).optional(),
});

/** What the mannequin wears, by place, and the body it is on. */
export const savedOutfitSchema = z.object({
  /** `null` is a place the shopper left bare on purpose. */
  slots: z.record(z.string().max(20), pieceSchema.nullable()),
  body: z.record(z.string().max(40), z.unknown()).nullable(),
});
export type SavedOutfit = z.infer<typeof savedOutfitSchema>;

export const putOutfitSchema = savedOutfitSchema.extend({
  /** The revision this was made from. 0 for a first one. */
  revision: z.number().int().min(0),
});
export const outfitReplySchema = savedOutfitSchema.extend({ revision: z.number() }).nullable();
