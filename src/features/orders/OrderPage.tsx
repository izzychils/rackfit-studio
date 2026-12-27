'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Button, ButtonLink, Card, Dialog, EmptyState, Skeleton } from '@/components/ui';
import { formatPrice } from '@/domain/catalog/price';
import type { Order } from '@/domain/shop/order';
import { stateLabel } from '@/domain/shop/states';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import { useCartStore } from '@/features/cart/store';
import { Totals } from '@/features/cart/Totals';
import { OrderLines } from '@/features/checkout/OrderLines';
import { ApiFailure, messageOf } from '@/lib/api';
import { orderApi } from './api';
import styles from './OrderPage.module.css';
import { OrderSteps } from './OrderSteps';
import { headlineFor, isWaiting } from './words';

/** The receipt, and afterwards the place to see where the parcel is. Emails link here. */
export function OrderPage({ id }: { id: string }) {
  const account = useAccount();
  const [order, setOrder] = useState<Order | null>(null);
  const [failure, setFailure] = useState<{ text: string; missing: boolean } | null>(null);
  const [busy, setBusy] = useState<'pay' | 'cancel' | null>(null);
  const [asking, setAsking] = useState(false);

  const load = useCallback(
    () =>
      orderApi.read(id).then(
        (next) => {
          setOrder(next);
          setFailure(null);
        },
        (error: unknown) =>
          setFailure({
            text: messageOf(error),
            missing: error instanceof ApiFailure && error.code !== 'NOT_OPEN' && error.status === 404,
          }),
      ),
    [id],
  );
  const member = account?.id;
  useEffect(() => {
    if (member) void load();
  }, [member, load]);

  if (account === null)
    return (
      <SignInFirst whole icon="lock" title="Sign in to see this order">
        Orders can only be opened by the account that made them.
      </SignInFirst>
    );
  if (!order)
    return failure ? (
      <EmptyState
        whole
        icon="alert"
        title={failure.missing ? 'We could not find that order' : 'The order did not load'}
        action={
          failure.missing ? (
            <ButtonLink href="/orders">See all your orders</ButtonLink>
          ) : (
            <Button onClick={() => void load()}>Try again</Button>
          )
        }
      >
        {failure.missing ? 'Check the link, and that you are signed in with the right account.' : failure.text}
      </EmptyState>
    ) : (
      <Skeleton height={360} />
    );

  const act = async (what: 'pay' | 'cancel', work: () => Promise<void>) => {
    setBusy(what);
    setFailure(null);
    try {
      await work();
    } catch (error) {
      await load();
      setFailure({ text: messageOf(error), missing: false });
    }
    setBusy(null);
  };
  const pay = () => act('pay', async () => window.location.assign(await orderApi.pay(id)));
  const cancel = () => {
    setAsking(false);
    return act('cancel', async () => {
      await orderApi.cancel(id);
      await load();
      void useCartStore.getState().load();
    });
  };
  const { title, text } = headlineFor(order);
  const { address } = order;

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <div className={styles.head} role="status">
          <h1 className="display">{title}</h1>
          <p>{text}</p>
          <p className={styles.number}>
            Order <strong className="numeric">{order.number}</strong>
          </p>
          {order.refund !== null && (
            <p>
              We sent back <strong className="numeric">{formatPrice({ amount: order.refund, currency: order.currency })}</strong>.
            </p>
          )}
        </div>
        {failure && (
          <p className={styles.failure} role="alert">
            {failure.text}
          </p>
        )}
        {isWaiting(order) && (
          <div className={styles.actions}>
            <Button size="large" icon="lock" disabled={busy !== null} onClick={() => void pay()}>
              {busy === 'pay' ? 'Opening the payment page…' : 'Pay now'}
            </Button>
            <Button size="large" tone="secondary" disabled={busy !== null} onClick={() => setAsking(true)}>
              {busy === 'cancel' ? 'Cancelling…' : 'Cancel the order'}
            </Button>
          </div>
        )}
        <OrderSteps order={order} />
        <section className={styles.where}>
          <div>
            <h2>Going to</h2>
            <p>
              {address.name}, {address.phone}
              <br />
              {address.street}, {address.city}, {stateLabel(address.state)}
              {order.note && (
                <>
                  <br />
                  {order.note}
                </>
              )}
            </p>
          </div>
          <div>
            <h2>Need help?</h2>
            <p>
              <Link href="/help">Read the help page</Link>
            </p>
          </div>
        </section>
      </div>
      <Card className={styles.summary!}>
        <h2>{order.paid ? 'Receipt' : 'Order'}</h2>
        <OrderLines lines={order.lines} currency={order.currency} />
        <Totals sums={order} label={order.paid ? 'Paid' : 'To pay'} />
        <Button tone="secondary" icon="download" block onClick={() => window.print()}>
          Print or save as PDF
        </Button>
      </Card>
      {asking && (
        <Dialog
          title="Cancel this order?"
          onClose={() => setAsking(false)}
          actions={
            <>
              <Button onClick={() => void cancel()}>Yes, cancel it</Button>
              <Button tone="secondary" onClick={() => setAsking(false)}>
                Keep it
              </Button>
            </>
          }
        >
          <p>The pieces go back on the rail, and somebody else can buy them. Nothing has been charged.</p>
        </Dialog>
      )}
    </div>
  );
}
