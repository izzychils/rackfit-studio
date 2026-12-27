'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { Badge, ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import { orderSummarySchema, type OrderSummary } from '@/domain/shop/contract';
import { formatDay, formatWindow } from '@/domain/shop/delivery';
import { formatKobo } from '@/domain/shop/money';
import { ORDER_LABEL, PAYMENT_LABEL } from '@/domain/shop/order-status';
import { callShop } from '@/features/cart/api';
import { LinePicture } from '@/features/cart/CartRow';
import styles from './OrderList.module.css';

/** Everything this account has ordered, newest first. */
export function OrderList() {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    callShop('/orders', z.array(orderSummarySchema)).then(setOrders, (e: Error) => setFailure(e.message));
  }, []);
  if (failure) return <p role="alert">{failure}</p>;
  if (!orders) return <Skeleton height={120} />;
  if (orders.length === 0)
    return (
      <EmptyState icon="cart" title="No orders yet" action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}>
        Orders you make while signed in are kept here.
      </EmptyState>
    );
  return (
    <ul className={styles.orders}>
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/orders/${o.token}`}>
            <span className={styles.pictures} aria-hidden>
              {o.pictures.slice(0, 3).map((p, i) => (
                <LinePicture key={i} src={p} />
              ))}
            </span>
            <span className={styles.what}>
              <strong className="numeric">{o.number}</strong>
              {formatDay(o.createdAt)}, {o.pieces} {o.pieces === 1 ? 'piece' : 'pieces'}
              {o.paymentStatus === 'paid' && <small>Arrives {formatWindow({ from: o.etaFrom, to: o.etaTo })}</small>}
            </span>
            <span className={styles.state}>
              <b className="numeric">{formatKobo(o.totalKobo)}</b>
              <Badge tone={o.paymentStatus === 'paid' ? 'lime' : 'plain'}>
                {o.paymentStatus === 'paid' ? ORDER_LABEL[o.status] : PAYMENT_LABEL[o.paymentStatus]}
              </Badge>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
