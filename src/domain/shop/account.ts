import { z } from 'zod';
import { NIGERIAN_STATES } from './states.ts';

/** Accounts, as the API writes them down and as the pages use them. */

const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a full email address.'));
const nameSchema = z.string().trim().min(2, 'Enter your name.').max(100);
const passwordSchema = z.string().min(8, 'Use at least 8 characters.').max(72, 'Use 72 characters or fewer.');
const codeSchema = z
  .string()
  .transform((v) => v.replace(/\s/g, ''))
  .refine((v) => /^\d{6}$/.test(v), 'Enter the six digits from the email.');
/** Nigerian mobile numbers, with or without the country code. The API keeps them as +234… */
const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^(\+?234|0)[789][01]\d{8}$/.test(v), 'Enter a Nigerian mobile number, like 0803 123 4567.');

export const addressSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  street: z.string().trim().min(4, 'Enter a house number and street.').max(200),
  city: z.string().trim().min(2, 'Enter a town or city.').max(80),
  state: z.enum(NIGERIAN_STATES, 'Choose a state.'),
});
export type Address = Record<'name' | 'phone' | 'street' | 'city' | 'state', string>;

export const registerSchema = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.') });
export const forgotSchema = z.object({ email: emailSchema });
export const confirmSchema = z.object({ email: emailSchema, otp: codeSchema });
export const newPasswordSchema = z.object({ new_password: passwordSchema });
export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Enter the password you use now.'),
  new_password: passwordSchema,
});
export const profileSchema = z.object({
  name: nameSchema,
  display_name: z.string().trim().max(60, 'Use 60 characters or fewer.'),
  phone: z.union([z.literal('').transform(() => null), phoneSchema]),
  default_address: addressSchema.nullable(),
});
export type ProfileInput = z.output<typeof profileSchema>;

/** Kept loose: an address from long ago may break a rule made since. */
export const addressWireSchema = z.object({
  name: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
  phone: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
  street: z.string(),
  city: z.string(),
  state: z.string(),
});

export const accountSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    display_name: z.string().nullish(),
    email: z.string(),
    phone: z.string().nullable(),
    default_address: addressWireSchema.nullable(),
  })
  .transform((c) => ({
    id: c.id,
    name: c.name,
    /** What other people see beside a published design. */
    displayName: c.display_name ?? '',
    email: c.email,
    phone: c.phone ?? '',
    address: c.default_address,
  }));
export type Account = z.output<typeof accountSchema>;

export const signedInSchema = z.object({ customer: accountSchema }).transform((r) => r.customer);
export const resetTokenSchema = z.object({ reset_token: z.string() }).transform((r) => r.reset_token);

/** A saved piece, named the way the API names it. */
export const savedPieceSchema = z
  .object({ product_id: z.string(), colour_id: z.string(), size_id: z.string() })
  .transform((p) => ({ productId: p.product_id, colorId: p.colour_id, sizeId: p.size_id }));
