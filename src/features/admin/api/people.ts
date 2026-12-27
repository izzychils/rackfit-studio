import { z } from 'zod';
import { adminCall, id, ignored, json, openCall } from './client';
import { tokensSchema } from './tokens';

/** Who may use the dashboard. */

export const adminSchema = z.object({
  id: z.string(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  is_super_admin: z.boolean(),
  is_active: z.boolean(),
  last_login: z.string().nullable(),
  created_at: z.string().nullable(),
});
export type Admin = z.infer<typeof adminSchema>;

export const loginSchema = tokensSchema.extend({ admin: adminSchema });
export const teamSchema = z.object({ admins: z.array(adminSchema), total: z.number() });

export const session = {
  signIn: (email: string, password: string) => openCall('/auth/login', json('POST', { email, password }), loginSchema),
  profile: () => adminCall('/auth/profile', {}, adminSchema),
  rename: (names: { first_name: string; last_name: string }) => adminCall('/auth/profile', json('PATCH', names), adminSchema),
  changePassword: (body: { current_password: string; new_password: string; confirm_new_password: string }) =>
    adminCall('/auth/change-password', json('POST', body), ignored),
};

export const team = {
  list: () => adminCall('/auth/admins', {}, teamSchema),
  add: (body: { first_name: string; last_name: string; email: string; password: string; is_super_admin: boolean }) =>
    adminCall('/auth/admins', json('POST', body), adminSchema),
  setActive: (admin: string, active: boolean) =>
    adminCall(`/auth/admins/${id(admin)}/${active ? 'activate' : 'deactivate'}`, { method: 'POST' }, adminSchema),
};
