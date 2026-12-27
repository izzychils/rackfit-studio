import { z } from 'zod';
import { ROLES } from '../roles.ts';
import { NIGERIAN_STATES } from '../states.ts';

export const emailSchema = z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a full email address.'));
/** Nigerian numbers, with or without the country code. Kept in one form: +234… */
export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^(\+?234|0)[789][01]\d{8}$/.test(v), 'Enter a Nigerian mobile number, like 0803 123 4567.')
  .transform((v) => `+234${v.replace(/^(\+?234|0)/, '')}`);

export const addressSchema = z.object({
  street: z.string().trim().min(4, 'Enter a house number and street.').max(160),
  city: z.string().trim().min(2, 'Enter a town or city.').max(80),
  state: z.enum(NIGERIAN_STATES, 'Choose a state.'),
  note: z.string().trim().max(200).default(''),
});
export type Address = z.infer<typeof addressSchema>;

const name = z.string().trim().min(2, 'Enter your name.').max(100);
const password = z.string().min(8, 'Use at least 8 characters.').max(200);

export const registerSchema = z.object({ name, email: emailSchema, password });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.').max(200) });
/** The password again, so a phone left on a table is not enough to delete somebody's account. */
export const leaveSchema = z.object({ password: z.string().min(1, 'Enter your password.').max(200) });
export const profileSchema = z.object({
  name,
  phone: z.union([z.literal(''), phoneSchema]),
  address: addressSchema.nullable(),
});
export type ProfileInput = z.input<typeof profileSchema>;

export const accountSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  address: addressSchema.nullable(),
  role: z.enum(ROLES).nullable(),
  demo: z.boolean(),
});
export type Account = z.infer<typeof accountSchema>;

/** `temporary` storage forgets everything when the server restarts. The page says so. */
export const visitSchema = z.object({ account: accountSchema.nullable(), temporary: z.boolean() });
export type Visit = z.infer<typeof visitSchema>;
