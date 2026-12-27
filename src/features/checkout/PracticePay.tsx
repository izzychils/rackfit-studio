'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { Button, ButtonLink, Card, EmptyState } from '@/components/ui';
import { callShop } from '@/features/cart/api';
import { useMounted } from '@/hooks/use-mounted';
import { ApiFailure } from '@/lib/api';
import styles from './PracticePay.module.css';

/** Stands where Paystack's page would be. It has two buttons and no card fields, on purpose. */
export function PracticePay() {
  const router = useRouter();
  const live = useMounted();
  const reference = useSearchParams().get('reference');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  if (!reference)
    return (
      <EmptyState icon="alert" title="No payment to practise" action={<ButtonLink href="/cart">Back to your cart</ButtonLink>}>
        This page only opens from the checkout.
      </EmptyState>
    );
  const answer = async (outcome: 'pay' | 'decline') => {
    setBusy(true);
    setFailure(null);
    try {
      const { order } = await callShop('/payments/practice', z.object({ order: z.string() }), {
        method: 'POST',
        body: { reference, outcome },
      });
      router.push(`/orders/${encodeURIComponent(order)}`);
    } catch (error) {
      setFailure(error instanceof ApiFailure ? error.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };
  return (
    <Card className={styles.card!}>
      <p className={styles.tag}>Practice payment. No money moves.</p>
      <p>
        Paystack is not connected on this site yet, so this page stands in for it. Choose how the payment should end, and the
        order carries on as it would for real.
      </p>
      <Button size="large" block disabled={busy || !live} onClick={() => void answer('pay')}>
        Pretend it was paid
      </Button>
      <Button tone="secondary" size="large" block disabled={busy || !live} onClick={() => void answer('decline')}>
        Pretend the card was declined
      </Button>
      {failure && (
        <p className={styles.failure} role="alert">
          {failure}
        </p>
      )}
    </Card>
  );
}
