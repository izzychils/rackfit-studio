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
 * it comes back from storage, so none of it is trusted.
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
const slotsSchema = z.record(z.string(), pieceSchema.nullable());
export const savedSchema = z.object({
  slots: slotsSchema,
  /** What was on before a look took its place. */
  own: slotsSchema.nullable().default(null),
  /** Null until the shopper changes the body themselves. */
  body: z.unknown(),
  /** The piece they were trying last. */
  last: z.object({ productId: z.string(), colorId: z.string(), sizeId: z.string() }).nullable(),
  styled: z.boolean(),
  follow: z.boolean(),
  unit: z.enum(UNITS),
  /** The sign-in whose measurements were put on, so they are only put on once. */
  bodyFrom: z.string().nullable().default(null),
});
export type Saved = z.output<typeof savedSchema>;

export const NOTHING_SAVED: Saved = {
  slots: {},
  own: null,
  body: null,
  last: null,
  styled: true,
  follow: false,
  unit: 'cm',
  bodyFrom: null,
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

function slotsOf(worn: Worn): Saved['slots'] {
  const slots: Saved['slots'] = {};
  for (const place of PLACES) if (worn[place] !== undefined) slots[place] = worn[place] ?? null;
  return slots;
}

/** The outfit as it stands, with the piece being tried in its own place. */
export function toSaved(
  s: Pick<StudioState, 'profile' | 'bodyChosen' | 'styled' | 'follow' | 'unit' | 'own'>,
  worn: Worn,
  last: SelectionIds | null,
): Omit<Saved, 'bodyFrom'> {
  return {
    slots: slotsOf(worn),
    own: s.own && slotsOf(s.own),
    body: s.bodyChosen ? s.profile : null,
    last,
    styled: s.styled,
    follow: s.follow,
    unit: s.unit,
  };
}
