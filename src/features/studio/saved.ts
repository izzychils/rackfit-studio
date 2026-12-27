import { z } from 'zod';
import { wardrobe } from '@/content';
import { BODY_POINTS, defaultProfile, PRESETS, SKIN_TONES, type AvatarProfile, type PresetId } from '@/domain/avatar/profile';
import type { SelectionIds } from '@/domain/catalog/catalog';
import { placeOf, PLACES } from '@/domain/catalog/kinds';
import { UNITS } from '@/domain/measurements';
import type { Worn } from '@/domain/styling/outfit';
import type { StudioState } from './store';

/**
 * What survives a reload: the clothes, the body, and how to show them. All of
 * it comes back from storage or a server, so none of it is trusted.
 */

const cm = z.number().min(10).max(260);
const bodySchema = z.object({
  presetId: z.enum(Object.keys(PRESETS) as [PresetId, ...PresetId[]]),
  dimensions: z.object({ chest: cm, waist: cm, hip: cm, shoulder: cm }),
  heightCm: cm,
  inseamCm: cm,
  measured: z.array(z.enum(BODY_POINTS)),
  skinToneId: z.enum(SKIN_TONES.map((t) => t.id) as [AvatarProfile['skinToneId'], ...AvatarProfile['skinToneId'][]]),
});

const pieceSchema = z.object({ productId: z.string(), colorId: z.string().optional(), sizeId: z.string().optional() });
export const savedSchema = z.object({
  slots: z.record(z.string(), pieceSchema.nullable()),
  /** Null until the shopper changes the body themselves. */
  body: z.unknown(),
  /** The piece they were trying last. */
  last: z.object({ productId: z.string(), colorId: z.string(), sizeId: z.string() }).nullable(),
  styled: z.boolean(),
  follow: z.boolean(),
  unit: z.enum(UNITS),
  /** The copy on the server this was made from. 0 when there is none. */
  revision: z.number(),
  /** True while the server has not heard about the latest change. */
  dirty: z.boolean(),
});
export type Saved = z.infer<typeof savedSchema>;

export const NOTHING_SAVED: Saved = {
  slots: {},
  body: null,
  last: null,
  styled: true,
  follow: false,
  unit: 'cm',
  revision: 0,
  dirty: false,
};

/** Leaves out anything the shop does not sell any more, or that would sit in the wrong place. */
export function toWorn(slots: Saved['slots']): Worn {
  const worn: Worn = {};
  for (const place of PLACES) {
    const piece = slots[place];
    if (piece === undefined) continue;
    if (piece === null) {
      worn[place] = null;
      continue;
    }
    const found = wardrobe.resolve(piece);
    if (!found || placeOf(found.product) !== place) continue;
    const { product, colorway, size } = found;
    worn[place] = { productId: product.id, colorId: colorway.id, ...(piece.sizeId === size.id && { sizeId: size.id }) };
  }
  return worn;
}

export function toBody(body: unknown): AvatarProfile | null {
  const read = bodySchema.safeParse(body);
  return read.success ? { ...defaultProfile(read.data.presetId), ...read.data } : null;
}

/** The outfit as it stands, with the piece being tried in its own place. */
export function toSaved(
  s: Pick<StudioState, 'profile' | 'bodyChosen' | 'styled' | 'follow' | 'unit'>,
  worn: Worn,
  last: SelectionIds | null,
): Omit<Saved, 'revision' | 'dirty'> {
  const slots: Saved['slots'] = {};
  for (const place of PLACES) if (worn[place] !== undefined) slots[place] = worn[place] ?? null;
  return { slots, body: s.bodyChosen ? s.profile : null, last, styled: s.styled, follow: s.follow, unit: s.unit };
}
