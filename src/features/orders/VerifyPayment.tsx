'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import type { Verified } from '@/domain/shop/order';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import { useCartStore } from '@/features/cart/store';
import { ApiFailure, messageOf } from '@/lib/api';
import { orderApi } from './api';
import styles from './OrderPage.module.css';

/** A bank transfer can take a little while. */
const TRIES = 10;
const EVERY_MS = 3000;

/** Paystack sends shoppers back here. The address only says which payment to ask about. */
export function VerifyPayment({ reference }: { reference: string | null }) {
  const account = useAccount();
  const [result, setResult] = useState<Verified | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [asking, setAsking] = useState(true);
  const member = account?.id;

  useEffect(() => {
    if (!reference || !member) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (left: number) => {
      let again = false;
      try {
        const next = await orderApi.verify(reference);
        if (stopped) return;
        setResult(next);
        setFailure(null);
        again = next.payment === 'pending';
        // What was paid for has left the cart.
        if (next.payment === 'success') void useCartStore.getState().load();
      } catch (error) {
        if (stopped) return;
        setFailure(messageOf(error));
        again = !(error instanceof ApiFailure) || error.retryable || error.status >= 500;
      }
      if (again && left > 1) timer = setTimeout(() => void ask(left - 1), EVERY_MS);
      else setAsking(false);
    };
    void ask(TRIES);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [reference, member, round]);

  const retry = useCallback(() => {
    setAsking(true);
    setRound((n) => n + 1);
  }, []);
  const [paying, setPaying] = useState(false);

  if (!reference)
    return (
      <EmptyState whole icon="alert" title="Nothing to check" action={<ButtonLink href="/orders">See your orders</ButtonLink>}>
        This page opens by itself after a payment. Your orders say what has been paid for.
      </EmptyState>
    );
  if (account === null)
    return (
      <SignInFirst whole icon="lock" title="Sign in to see your order">
        If your payment went through, the order is safe. Sign in and it will be here.
      </SignInFirst>
    );
  if (!result && !failure) return <Checking />;
  if (!result)
    return asking ? (
      <Checking />
    ) : (
      <EmptyState whole icon="alert" title="We could not check the payment" action={<Button onClick={retry}>Check again</Button>}>
        {failure} If you paid, the shop hears about it from Paystack as well, so your money is not lost.
      </EmptyState>
    );

  const { order, payment } = result;
  const payAgain = async () => {
    setPaying(true);
    try {
      window.location.assign(await orderApi.pay(order.id));
    } catch (error) {
      setFailure(messageOf(error));
      setPaying(false);
    }
  };
  if (payment === 'success')
    return order.status === 'cancelled' ? (
      <EmptyState
        whole
        icon="clock"
        title="Your payment came in late"
        action={<ButtonLink href={`/orders/${order.id}`}>See the order</ButtonLink>}
      >
        The hour was up and the pieces had gone. We have your payment for {order.number}, and we will be in touch about it.
      </EmptyState>
    ) : (
      <EmptyState
        whole
        icon="check"
        title="Thank you, it is paid for"
        action={<ButtonLink href={`/orders/${order.id}`}>Follow order {order.number}</ButtonLink>}
      >
        We are getting it ready. A receipt is on its way to your email.
      </EmptyState>
    );
  if (payment === 'failed')
    return (
      <EmptyState
        whole
        icon="alert"
        title="The payment did not go through"
        action={
          <div className={styles.actions}>
            <Button disabled={paying} onClick={() => void payAgain()}>
              {paying ? 'Opening the payment page…' : 'Try again'}
            </Button>
            <ButtonLink href={`/orders/${order.id}`} tone="secondary">
              See the order
            </ButtonLink>
          </div>
        }
      >
        {failure ?? 'Nothing was charged. Your pieces are still held for you.'}
      </EmptyState>
    );
  return (
    <EmptyState
      whole
      icon="clock"
      title={asking ? 'Waiting for your payment' : 'Your payment has not arrived yet'}
      action={
        <div className={styles.actions}>
          {!asking && <Button onClick={retry}>Check again</Button>}
          <ButtonLink href={`/orders/${order.id}`} tone="secondary">
            See the order
          </ButtonLink>
        </div>
      }
    >
      Bank transfers can take a few minutes. You can close this page: the order updates by itself when the money comes in.
    </EmptyState>
  );
}

function Checking() {
  return (
    <div role="status" aria-label="Checking your payment">
      <Skeleton height={260} />
    </div>
  );
}
