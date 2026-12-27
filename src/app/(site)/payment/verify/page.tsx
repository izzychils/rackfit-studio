import type { Metadata } from 'next';
import { Section } from '@/components/layout/Section';
import { VerifyPayment } from '@/features/orders/VerifyPayment';

export const metadata: Metadata = { title: 'Checking your payment', robots: { index: false } };

/** Paystack adds `trxref` and `reference` to this address. They are the same. */
export default async function Page({ searchParams }: PageProps<'/payment/verify'>) {
  const { reference, trxref } = await searchParams;
  const asked = reference ?? trxref;
  return (
    <Section close>
      <VerifyPayment reference={typeof asked === 'string' ? asked : null} />
    </Section>
  );
}
