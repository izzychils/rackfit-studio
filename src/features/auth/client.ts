import { accountSchema, resetTokenSchema, signedInSchema, type Account, type ProfileInput } from '@/domain/shop/account';
import { oneIn } from '@/domain/wire';
import { ApiFailure } from '@/lib/api';
import { nothing, shop } from '@/lib/shop-api';

const profile = oneIn('customer', accountSchema);

/** Everything the site asks about accounts. The session itself is a cookie that scripts cannot read. */
export const authApi = {
  current: (): Promise<Account> => shop('/me', profile),
  /** The API answers by emailing a six-digit code. */
  register: (body: { name: string; email: string; password: string }) =>
    shop('/auth/register', nothing, { method: 'POST', body }),
  confirm: (body: { email: string; otp: string }) => shop('/auth/verify-email', signedInSchema, { method: 'POST', body }),
  sendCode: (email: string) => shop('/auth/resend-otp', nothing, { method: 'POST', body: { email } }),
  /** Null means the account is there, but its email was never confirmed. */
  signIn: async (body: { email: string; password: string }): Promise<Account | null> => {
    try {
      return await shop('/auth/login', signedInSchema, { method: 'POST', body });
    } catch (error) {
      if (error instanceof ApiFailure && error.code === 'EMAIL_NOT_VERIFIED') return null;
      throw error;
    }
  },
  signOut: () => shop('/auth/logout', nothing, { method: 'POST' }),
  forgot: (email: string) => shop('/auth/forgot-password', nothing, { method: 'POST', body: { email } }),
  confirmReset: (body: { email: string; otp: string }) =>
    shop('/auth/verify-reset-otp', resetTokenSchema, { method: 'POST', body }),
  resetPassword: (body: { reset_token: string; new_password: string }) =>
    shop('/auth/reset-password', nothing, { method: 'POST', body }),
  changePassword: (body: { current_password: string; new_password: string }) =>
    shop('/auth/change-password', nothing, { method: 'POST', body }),
  saveProfile: (body: Partial<ProfileInput>) => shop('/me', profile, { method: 'PATCH', body }),
};
