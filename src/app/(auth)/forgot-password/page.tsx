import type { Metadata } from 'next';
import { ForgotForm } from '@/features/auth/ForgotForm';

export const metadata: Metadata = { title: 'Forgotten password' };

export default function Page() {
  return <ForgotForm />;
}
