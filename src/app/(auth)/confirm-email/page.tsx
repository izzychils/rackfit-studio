import type { Metadata } from 'next';
import { ConfirmForm } from '@/features/auth/ConfirmForm';

export const metadata: Metadata = { title: 'Enter your code' };

export default function Page() {
  return <ConfirmForm />;
}
