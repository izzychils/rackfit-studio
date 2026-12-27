import { z } from 'zod';
import { NIGERIAN_STATES } from '../states.ts';
import { addressSchema, emailSchema, phoneSchema } from './account.ts';
import { cartLineSchema } from './cart.ts';

export const deliveryChoiceSchema = z.object({
  id: z.string(),
  name: z.string(),
  feeKobo: z.number(),
  from: z.string(),
  to: z.string(),
});
export type DeliveryChoice = z.infer<typeof deliveryChoiceSchema>;

export const quoteRequestSchema = z.object({
  state: z.enum(NIGERIAN_STATES, 'Choose a state.'),
  /** Left out, the cheapest choice for that state is used. */
  deliveryId: z.string().max(60).nullable().default(null),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .max(40)
    .nullable()
    .default(null)
    .transform((c) => c || null),
});
export type QuoteRequest = z.input<typeof quoteRequestSchema>;

export const totalsSchema = z.object({
  subtotalKobo: z.number(),
  customisationKobo: z.number(),
  discountKobo: z.number(),
  shippingKobo: z.number(),
  taxKobo: z.number(),
  totalKobo: z.number(),
});

/** What the shop promises, for a few minutes: every price, the fee and the dates. */
export const quoteBodySchema = z.object({
  cartVersion: z.number(),
  currency: z.string(),
  lines: z.array(cartLineSchema),
  state: z.enum(NIGERIAN_STATES),
  delivery: deliveryChoiceSchema,
  makingDays: z.number(),
  code: z.string().nullable(),
  tax: z.object({ basisPoints: z.number(), included: z.boolean() }),
  totals: totalsSchema,
});
export type QuoteBody = z.infer<typeof quoteBodySchema>;

export const quoteSchema = quoteBodySchema.extend({
  id: z.string(),
  expiresAt: z.string(),
  choices: z.array(deliveryChoiceSchema),
  /** Why the code was not used, if one was given. */
  codeProblem: z.string().nullable(),
});
export type Quote = z.infer<typeof quoteSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(100),
  email: emailSchema,
  phone: phoneSchema,
});

export const paySchema = z.object({
  quoteId: z.string().min(1).max(60),
  contact: contactSchema,
  address: addressSchema,
  /** One press of the button is one order, however often the request is sent. */
  key: z.string().min(8).max(80),
});
export type PayRequest = z.input<typeof paySchema>;

/** Where to send the shopper to pay, and where to find the order afterwards. */
export const paymentStartSchema = z.object({ url: z.string(), order: z.string() });
export type PaymentStart = z.infer<typeof paymentStartSchema>;

export const checkoutInfoSchema = z.object({
  /** `practice` moves no money. `off` means the shop cannot take orders yet. */
  payments: z.enum(['live', 'test', 'practice', 'off']),
  temporary: z.boolean(),
  states: z.array(z.string()),
});
export type CheckoutInfo = z.infer<typeof checkoutInfoSchema>;
