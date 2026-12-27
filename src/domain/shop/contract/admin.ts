import { z } from 'zod';
import { ORDER_STATUSES } from '../order-status.ts';
import { ROLES } from '../roles.ts';
import { NIGERIAN_STATES } from '../states.ts';
import { emailSchema } from './account.ts';
import { PRINT_SIDES } from './design.ts';
import { orderSummarySchema } from './order.ts';

const money = z.number().int().min(0).max(100_000_000_00);
const reason = z.string().trim().min(3, 'Say why, in a few words.').max(200);
const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and dashes.')
  .max(60);

export const staffSessionSchema = z.object({
  account: z.object({ name: z.string(), email: z.string(), demo: z.boolean() }).nullable(),
  role: z.enum(ROLES).nullable(),
  /** Whether anyone may look around with a demo role. Never on with a real database. */
  demo: z.boolean(),
  /** Whether a first owner can still be set up with the code from the server's settings. */
  setup: z.boolean(),
  temporary: z.boolean(),
  /** Whether the separate try-on API is connected. */
  service: z.boolean(),
});
export type StaffSession = z.infer<typeof staffSessionSchema>;
export const demoRoleSchema = z.object({ role: z.enum(ROLES) });
export const setupSchema = z.object({ code: z.string().min(1).max(200) });

export const PRODUCT_STATUSES = ['draft', 'published', 'archived'] as const;
export const SIZE_SYSTEMS = ['alpha', 'EU', 'one-size'] as const;

const chartSizeSchema = z.object({
  id: slug,
  label: z.string().trim().min(1).max(20),
  /** Centimetres per point, for example { chest: 108 }. */
  measurements: z.record(z.string().max(20), z.number().min(0).max(320)).default({}),
  footLengthMm: z.number().min(150).max(350).optional(),
});
export type ChartSize = z.infer<typeof chartSizeSchema>;

const colorSchema = z.object({
  id: slug,
  label: z.string().trim().min(1).max(40),
  hex: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, 'Choose a colour.')
    .toLowerCase(),
  picture: z.string().max(300).nullable().default(null),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2, 'Give it a name.').max(80),
  summary: z.string().trim().max(400).default(''),
  material: z.string().trim().max(120).default(''),
  stretch: z.enum(['none', 'low', 'high']).nullable().default(null),
  categoryId: z.string().min(1, 'Choose a category.').max(60),
  sizeSystem: z.enum(SIZE_SYSTEMS),
  measurementType: z.enum(['garment', 'body']),
  sizes: z.array(chartSizeSchema).min(1, 'Add at least one size.').max(20),
  colors: z.array(colorSchema).min(1, 'Add at least one colour.').max(16),
  /** Used for every variant that has no price of its own yet. */
  priceKobo: money,
  design: z.object({
    sides: z.array(z.enum(PRINT_SIDES)),
    widthCm: z.number().min(5).max(60).nullable(),
    heightCm: z.number().min(5).max(80).nullable(),
    feeKobo: money,
    days: z.number().int().min(0).max(60),
  }),
});
export type ProductForm = z.input<typeof productInputSchema>;
export const createProductSchema = productInputSchema.extend({ id: slug });
export const updateProductSchema = productInputSchema.extend({ version: z.number().int() });
export const productStatusSchema = z.object({ status: z.enum(PRODUCT_STATUSES), version: z.number().int() });

export const variantRowSchema = z.object({
  id: z.string(),
  productId: z.string(),
  product: z.string(),
  color: z.string(),
  colorId: z.string(),
  size: z.string(),
  sizeId: z.string(),
  sku: z.string(),
  priceKobo: z.number(),
  stock: z.number(),
  reserved: z.number(),
  active: z.boolean(),
  version: z.number(),
});
export type VariantRow = z.infer<typeof variantRowSchema>;

export const adminProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  categoryId: z.string(),
  category: z.string(),
  status: z.enum(PRODUCT_STATUSES),
  sample: z.boolean(),
  /** Whether this site has a 3D shape for it. */
  shaped: z.boolean(),
  picture: z.string().nullable(),
  colors: z.number(),
  variants: z.number(),
  stock: z.number(),
  available: z.number(),
  priceFromKobo: z.number(),
  priceToKobo: z.number(),
  version: z.number(),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

export const productDetailSchema = productInputSchema.extend({
  id: z.string(),
  status: z.enum(PRODUCT_STATUSES),
  version: z.number(),
  chartVersion: z.number(),
  shaped: z.boolean(),
  /** What still stops it from being published. */
  missing: z.array(z.string()),
  variants: z.array(variantRowSchema),
});
export type ProductDetail = z.infer<typeof productDetailSchema>;

export const updateVariantSchema = z.object({
  sku: z.string().trim().toUpperCase().min(3).max(80),
  priceKobo: money,
  active: z.boolean(),
  version: z.number().int(),
});
export const STOCK_REASONS = ['Delivery received', 'Stock count', 'Damaged or lost', 'Customer return', 'Correction'] as const;
export const adjustStockSchema = z.object({
  change: z
    .number()
    .int()
    .min(-100_000)
    .max(100_000)
    .refine((n) => n !== 0, 'Enter how many to add or take away.'),
  reason: z.enum(STOCK_REASONS),
  note: z.string().trim().max(200).default(''),
});
export const stockMoveSchema = z.object({
  id: z.number(),
  change: z.number(),
  stockAfter: z.number(),
  reason: z.string(),
  note: z.string(),
  actor: z.string(),
  at: z.string(),
});

export const categorySchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  name: z.string(),
  position: z.number(),
  active: z.boolean(),
  products: z.number(),
});
export type ShopCategory = z.infer<typeof categorySchema>;
export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, 'Give it a name.').max(40),
  parentId: z.string().max(60).nullable(),
  active: z.boolean().default(true),
});

export const fulfilmentSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().trim().max(200).default(''),
  version: z.number().int(),
});
export const etaSchema = z
  .object({ from: z.iso.date(), to: z.iso.date(), reason, version: z.number().int() })
  .refine((e) => e.from <= e.to, { message: 'The last day cannot be before the first.', path: ['to'] });
export const settleSchema = z.object({ decision: z.enum(['accept', 'cancel']), reason, version: z.number().int() });

export const policyInputSchema = z
  .object({
    name: z.string().trim().min(2, 'Give it a name.').max(60),
    states: z.array(z.enum(NIGERIAN_STATES)).min(1, 'Choose at least one state.'),
    feeKobo: money,
    minDays: z.number().int().min(0).max(90),
    maxDays: z.number().int().min(0).max(90),
    cutoffHour: z.number().int().min(0).max(24),
    active: z.boolean(),
  })
  .refine((p) => p.maxDays >= p.minDays, { message: 'The longest time cannot be shorter than the shortest.', path: ['maxDays'] });
export const policySchema = z.object({
  id: z.string(),
  name: z.string(),
  states: z.array(z.string()),
  feeKobo: z.number(),
  minDays: z.number(),
  maxDays: z.number(),
  cutoffHour: z.number(),
  active: z.boolean(),
  version: z.number(),
});
export type AdminPolicy = z.infer<typeof policySchema>;
export const closedDaySchema = z.object({ day: z.iso.date(), note: z.string().trim().max(80).default('') });
export const deliverySettingsSchema = z.object({
  policies: z.array(policySchema),
  closed: z.array(z.object({ day: z.string(), note: z.string() })),
});

export const staffMemberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  since: z.string(),
  you: z.boolean(),
});
export type StaffMember = z.infer<typeof staffMemberSchema>;
export const addStaffSchema = z.object({ email: emailSchema, role: z.enum(ROLES) });
export const changeStaffSchema = z.object({ role: z.enum(ROLES) });

export const settingsSchema = z.object({
  name: z.string().trim().min(2, 'Give the shop a name.').max(60),
  supportEmail: z.union([z.literal(''), emailSchema]),
  supportPhone: z.string().trim().max(30),
  taxBasisPoints: z.number().int().min(0).max(5000),
  taxIncluded: z.boolean(),
});
export type ShopSettings = z.infer<typeof settingsSchema>;

export const discountInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,30}$/, 'Use 3 to 30 letters, numbers or dashes.'),
    percent: z.number().int().min(0).max(100),
    amountKobo: money,
    minimumKobo: money,
    maxUses: z.number().int().min(1).nullable(),
    active: z.boolean(),
  })
  .refine((d) => d.percent > 0 !== d.amountKobo > 0, { message: 'Set a percentage or an amount, not both.', path: ['percent'] });
export const discountSchema = z.object({
  code: z.string(),
  percent: z.number(),
  amountKobo: z.number(),
  minimumKobo: z.number(),
  maxUses: z.number().nullable(),
  used: z.number(),
  active: z.boolean(),
});
export type AdminDiscount = z.infer<typeof discountSchema>;

export const auditRowSchema = z.object({
  id: z.number(),
  actor: z.string(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string(),
  reason: z.string(),
  at: z.string(),
});

export const pageOf = <T extends z.ZodType>(row: T) => z.object({ rows: z.array(row), total: z.number() });

export const overviewSchema = z.object({
  /** True while payments are only practised. Then every figure below is of practice orders. */
  practice: z.boolean(),
  salesKobo: z.number(),
  paidOrders: z.number(),
  practiceOrders: z.number(),
  toPrepare: z.number(),
  toCheck: z.number(),
  published: z.number(),
  low: z.array(variantRowSchema),
  recent: z.array(orderSummarySchema),
  /** Paid orders per day for the last two weeks, oldest first. */
  days: z.array(z.object({ day: z.string(), kobo: z.number(), orders: z.number() })),
});
export type Overview = z.infer<typeof overviewSchema>;
