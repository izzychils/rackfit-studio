import { z } from 'zod';
import { FIT_POINTS } from '../measurements.ts';

/**
 * The catalogue contract. One product feeds three engines that know nothing
 * about each other: photo try-on, the avatar renderer, and the fit engine.
 * Adding a garment should mean adding data here, not editing a component.
 */

export const CATEGORIES = ['tops', 'bottoms', 'one-piece', 'outerwear', 'shoes', 'accessories'] as const;
export const categorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof categorySchema>;

/** What a product can honestly do. UI actions key off this, never off category. */
export const MODES = ['rack', 'avatar', 'photo', 'fit'] as const;
export const modeSchema = z.enum(MODES);
export type Mode = z.infer<typeof modeSchema>;

/** Surface the renderer gives the main cloth. */
export const finishSchema = z.enum([
  'nylon',
  'canvas',
  'fleece',
  'jersey',
  'poplin',
  'linen',
  'twill',
  'denim',
  'corduroy',
  'ripstop',
  'suede',
  'leather',
  'mesh',
  'knit',
  'acetate',
]);
export type Finish = z.infer<typeof finishSchema>;

/** How the asset pipeline and the renderer should treat the geometry. */
export const assetKindSchema = z.enum(['top', 'trousers', 'skirt', 'shoe', 'headwear', 'eyewear', 'bag']);
export type AssetKind = z.infer<typeof assetKindSchema>;

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const hex = z.string().regex(/^#[0-9a-f]{6}$/);
/** A pleated hem is the widest thing on the rack, at about two and a half metres. */
const cm = z.number().positive().max(320);

export const colorwaySchema = z.object({
  id: slug,
  label: z.string().min(1),
  hex,
  /** Rib, lining and trim colour. */
  trimHex: hex,
  available: z.boolean().default(true),
  /** False when the shop has no garment picture for photo try-on in this colour. */
  photo: z.boolean().default(true),
  /** Only for a colour added by the seller. Ours have rendered stills. */
  picture: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined)
    .optional(),
});
export type Colorway = z.infer<typeof colorwaySchema>;

/**
 * Where a size's numbers came from. "sample-spec" is the specification the
 * RackFit sample garment is cut to. It is exact for the 3D asset, but it has
 * not been taken from a manufactured piece with a tape measure.
 */
export const provenanceSchema = z.enum(['measured', 'sample-spec', 'estimated']);
export type Provenance = z.infer<typeof provenanceSchema>;

/** Finished garment measurements. Circumferences are the full way around. */
export const garmentMeasurementsSchema = z
  .object({
    shoulder: cm,
    chest: cm,
    waist: cm,
    hip: cm,
    thigh: cm,
    inseam: cm,
    /** Highest shoulder point to hem. */
    length: cm,
    /** Shoulder point to cuff edge. 0 means sleeveless. */
    sleeve: z.number().min(0).max(120),
    bicep: cm,
    cuff: cm,
    hem: cm,
    /** Crotch to top of waistband, along the front. */
    rise: cm,
  })
  .partial();
export type GarmentMeasurements = z.infer<typeof garmentMeasurementsSchema>;

export const sizeSpecSchema = z.object({
  id: slug,
  label: z.string().min(1),
  system: z.enum(['alpha', 'EU', 'one-size']),
  garment: garmentMeasurementsSchema,
  /** Footwear only: the foot length this brand cuts the size for. */
  footLengthMm: z.number().min(150).max(350).optional(),
  provenance: provenanceSchema,
  available: z.boolean().default(true),
});
export type SizeSpec = z.infer<typeof sizeSpecSchema>;

/**
 * Intended ease (garment minus body) per point, for this product only. Ease
 * that suits a bomber would be wrong for a tee, so there is no global default.
 */
export const easeBandSchema = z
  .object({ min: z.number(), max: z.number(), critical: z.boolean() })
  .refine((b) => b.min < b.max, 'ease band min must be below max');
export type EaseBand = z.infer<typeof easeBandSchema>;

/** Every field of a product. The dashboard adds a few of its own to these. */
export const productFields = {
  id: slug,
  name: z.string().min(1),
  category: categorySchema,
  summary: z.string().min(1),
  material: z.string().min(1),
  /** Null when the seller has not said. The UI must not guess. */
  stretch: z.enum(['none', 'low', 'high']).nullable(),
  /** A placeholder is a sample price. The shop says so beside it. */
  price: z.object({ amount: z.number().min(0), currency: z.string().length(3), placeholder: z.boolean() }),
  hero: z.boolean().default(false),
  /** Shown as new in the shop. */
  fresh: z.boolean().default(false),
  modes: z.array(modeSchema),
  colorways: z.array(colorwaySchema).min(1),
  sizes: z.array(sizeSpecSchema).min(1),
  defaultSizeId: slug,
  /** Opening A/B comparison. Both must be sizes of this product. */
  compareSizeIds: z
    .tuple([slug, slug])
    .nullish()
    .transform((v) => v ?? undefined)
    .optional(),
  easeBands: z.partialRecord(z.enum(FIT_POINTS), easeBandSchema).default({}),
  asset: z.object({
    kind: assetKindSchema,
    finish: finishSchema,
    /** Bumped when geometry changes, so a cached asset is never mismatched. */
    version: z.number().int().positive(),
    /** Footwear only: height of foot that cannot be seen inside it. 0 for a slide. */
    coversFootCm: z.number().min(0).max(40).default(0),
    /** Size IDs that have their own avatar geometry. */
    fittedSizeIds: z.array(slug).default([]),
  }),
  rights: z.object({ owner: z.string().min(1), license: z.string().min(1) }),
  /** How many are left, by colour and then size. Empty until the shop has said. */
  stock: z.record(z.string(), z.record(z.string(), z.number())).default({}),
};

export const productSchema = z.object(productFields).superRefine((p, ctx) => {
  const sizeIds = new Set(p.sizes.map((s) => s.id));
  const fail = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });

  if (sizeIds.size !== p.sizes.length) fail('duplicate size id', ['sizes']);
  if (new Set(p.colorways.map((c) => c.id)).size !== p.colorways.length) fail('duplicate colour id', ['colorways']);
  if (!sizeIds.has(p.defaultSizeId)) fail('defaultSizeId is not one of the sizes', ['defaultSizeId']);
  for (const id of p.compareSizeIds ?? []) if (!sizeIds.has(id)) fail(`unknown compare size ${id}`, ['compareSizeIds']);
  for (const id of p.asset.fittedSizeIds) if (!sizeIds.has(id)) fail(`unknown fitted size ${id}`, ['asset', 'fittedSizeIds']);
  if (p.modes.includes('fit') && !Object.values(p.easeBands).some((b) => b?.critical)) {
    fail('a product that offers fit guidance needs at least one critical ease band', ['easeBands']);
  }
  if (p.modes.includes('photo') && (p.category === 'shoes' || p.category === 'accessories')) {
    fail('the photo provider documents garments only', ['modes']);
  }
});
export type Product = z.infer<typeof productSchema>;
export type ProductInput = z.input<typeof productSchema>;
