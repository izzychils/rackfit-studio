'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Button, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import type { Order } from '@/domain/shop/contract';
import { formatWindow } from '@/domain/shop/delivery';
import { canRetry } from '@/domain/shop/order-status';
import { checkoutApi } from '@/features/cart/api';
import { useCartStore } from '@/features/cart/store';
import { Totals } from '@/features/cart/Totals';
import { OrderLines } from '@/features/checkout/OrderLines';
import { ApiFailure } from '@/lib/api';
import styles from './OrderPage.module.css';
import { OrderSteps } from './OrderSteps';
import { headlineFor } from './words';

/** While the payment company is still deciding, ask again, for about two minutes. */
const ASK_MS = 4000;
const ASK_TIMES = 30;

/** The receipt, and afterwards the place to see where the parcel is. */
export function OrderPage({ token }: { token: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [paying, setPaying] = useState(false);
  const [asked, setAsked] = useState(0);

  const load = useCallback(
    () =>
      checkoutApi.order(token).then(
        (next) => {
          setOrder(next);
          setFailure(null);
        },
        (error: unknown) => setFailure(error instanceof ApiFailure ? error : new ApiFailure(0, 'Something went wrong.')),
      ),
    [token],
  );
  useEffect(() => void load(), [load]);
  const paid = order?.paymentStatus === 'paid';
  useEffect(() => {
    // What was paid for has left the cart.
    if (paid) void useCartStore.getState().load();
  }, [paid]);
  const waiting = order?.paymentStatus === 'pending';
  useEffect(() => {
    if (!waiting || asked >= ASK_TIMES) return;
    const timer = setTimeout(() => void load().then(() => setAsked((n) => n + 1)), ASK_MS);
    return () => clearTimeout(timer);
  }, [waiting, asked, load]);

  if (!order)
    return failure ? (
      <EmptyState
        icon="alert"
        title={failure.status === 404 ? 'We could not find that order' : 'The order did not load'}
        action={
          failure.status === 404 ? (
            <ButtonLink href="/shop">Back to the shop</ButtonLink>
          ) : (
            <Button onClick={() => void load()}>Try again</Button>
          )
        }
      >
        {failure.status === 404 ? 'Check the link. It has to be the whole address.' : failure.message}
      </EmptyState>
    ) : (
      <Skeleton height={360} />
    );

  const payAgain = async () => {
    setPaying(true);
    try {
      window.location.assign((await checkoutApi.retry(token)).url);
    } catch (error) {
      setFailure(error instanceof ApiFailure ? error : new ApiFailure(0, 'Something went wrong. Nothing was charged.'));
      setPaying(false);
      void load();
    }
  };
  const { title, text } = headlineFor(order);
  const { address, support } = order;

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        {order.practice && <p className={styles.practice}>Practice order. No money moved, and nothing will be sent.</p>}
        <div className={styles.head} role="status">
          <h1 className="display">{title}</h1>
          <p>{text}</p>
          <p className={styles.number}>
            Order <strong className="numeric">{order.number}</strong>
          </p>
        </div>
        {failure && (
          <p className={styles.failure} role="alert">
            {failure.message}
          </p>
        )}
        {canRetry(order.paymentStatus) && order.status !== 'cancelled' && (
          <Button size="large" disabled={paying} onClick={() => void payAgain()}>
            {paying ? 'Opening the payment page…' : order.paymentStatus === 'pending' ? 'Finish paying' : 'Try paying again'}
          </Button>
        )}
        <OrderSteps order={order} />
        <section className={styles.where}>
          <div>
            <h2>Arrives</h2>
            <p>
              {formatWindow({ from: order.etaFrom, to: order.etaTo })}
              <br />
              {order.delivery.name}
            </p>
          </div>
          <div>
            <h2>Going to</h2>
            <p>
              {order.name}, {order.phone}
              <br />
              {address.street}, {address.city}, {address.state}
              {address.note && (
                <>
                  <br />
                  {address.note}
                </>
              )}
            </p>
          </div>
          <div>
            <h2>Need help?</h2>
            <p>
              {support.email ? (
                <a href={`mailto:${support.email}?subject=Order%20${order.number}`}>{support.email}</a>
              ) : (
                <Link href="/help">Read the help page</Link>
              )}
              {support.phone && (
                <>
                  <br />
                  <a href={`tel:${support.phone}`}>{support.phone}</a>
                </>
              )}
            </p>
          </div>
        </section>
      </div>
      <Card className={styles.summary!}>
        <h2>{paid ? 'Receipt' : 'Order'}</h2>
        <OrderLines
          lines={order.lines.map((l) => ({ ...l, eachKobo: l.unitKobo + l.designFeeKobo, designed: l.designId !== null }))}
        />
        <Totals totals={order.totals} tax={order.tax} code={order.code} label={paid ? 'Paid' : 'To pay'} />
        <p className={styles.quiet}>
          Keep this page’s address: it is the only way back to the order without an account. We do not send emails yet.
        </p>
        <Button tone="secondary" icon="download" block onClick={() => window.print()}>
          Print or save as PDF
        </Button>
      </Card>
    </div>
  );
}
