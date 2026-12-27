'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import { formatPrice } from '@/domain/catalog/price';
import { STATUS_LABEL, type Order } from '@/domain/shop/order';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import { LinePicture } from '@/features/cart/CartRow';
import { messageOf } from '@/lib/api';
import { orderApi } from './api';
import styles from './OrderList.module.css';
import { dayOf, isWaiting, timeOf } from './words';

/** Everything this account has ordered, newest first. */
export function OrderList() {
  const account = useAccount();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const load = useCallback(() => orderApi.list().then(setOrders, (error: unknown) => setFailure(messageOf(error))), []);
  const retry = () => {
    setFailure(null);
    void load();
  };
  const member = account?.id;
  useEffect(() => {
    if (member) void load();
  }, [member, load]);

  if (account === null)
    return (
      <SignInFirst icon="truck" title="Sign in to see your orders">
        Every order you make is kept in your account.
      </SignInFirst>
    );
  if (failure)
    return (
      <EmptyState icon="alert" title="Your orders did not load" action={<Button onClick={retry}>Try again</Button>}>
        {failure}
      </EmptyState>
    );
  if (!orders) return <Skeleton height={120} />;
  if (orders.length === 0)
    return (
      <EmptyState icon="truck" title="No orders yet" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
        What you buy shows up here, with where it has got to.
      </EmptyState>
    );
  return (
    <ul className={styles.orders}>
      {orders.map((o) => {
        const pieces = o.lines.reduce((n, l) => n + l.quantity, 0);
        return (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`}>
              <span className={styles.pictures} aria-hidden>
                {o.lines.slice(0, 3).map((l, i) => (
                  <LinePicture key={i} {...l} />
                ))}
              </span>
              <span className={styles.what}>
                <strong className="numeric">{o.number}</strong>
                {dayOf(o.createdAt)}, {pieces} {pieces === 1 ? 'piece' : 'pieces'}
                {isWaiting(o) && o.payBefore && <small>Held for you until {timeOf(o.payBefore)}</small>}
              </span>
              <Badge tone={isWaiting(o) ? 'lime' : 'accent'}>{STATUS_LABEL[o.status]}</Badge>
              <b className="numeric">{formatPrice({ amount: o.total, currency: o.currency })}</b>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
