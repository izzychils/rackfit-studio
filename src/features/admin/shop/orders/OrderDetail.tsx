'use client';

import { useState } from 'react';
import { Badge, ButtonLink, Skeleton } from '@/components/ui';
import type { Order } from '@/domain/shop/contract';
import { formatWindow } from '@/domain/shop/delivery';
import { Totals } from '@/features/cart/Totals';
import { OrderLines } from '@/features/checkout/OrderLines';
import { formatMoment } from '../../parts/format';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { OrderBadge } from '../../parts/StatusBadge';
import { useResource } from '../../use-resource';
import { ordersApi } from '../api';
import { useMay } from '../session';
import { NextStep } from './NextStep';
import styles from './OrderDetail.module.css';

export function OrderDetail({ id }: { id: string }) {
  const { data, error, reload } = useResource(id, () => ordersApi.get(id));
  /** The order as the last change left it. Newer than what was loaded. */
  const [changed, setChanged] = useState<Order | null>(null);
  const order = changed ?? data;
  const fulfil = useMay('orders.fulfil');

  if (!order)
    return (
      <>
        <PageHead title="Order" />
        {error ? <Failed error={error} onRetry={reload} /> : <Skeleton height={420} />}
      </>
    );
  const { address, lines } = order;
  const artwork = lines.flatMap((l) => l.artwork.map((a) => ({ ...a, piece: l.name })));
  return (
    <>
      <PageHead title={order.number} lead={`Placed ${formatMoment(order.createdAt)}`}>
        <OrderBadge order={order} />
        {order.practice && <Badge>Practice, no money moved</Badge>}
        <ButtonLink href="/admin/orders" tone="secondary" size="small" icon="back">
          All orders
        </ButtonLink>
      </PageHead>
      <div className={panel.split}>
        <div className={panel.stack}>
          {fulfil ? (
            <NextStep key={order.version} order={order} onChange={setChanged} onStale={reload} />
          ) : (
            <Notice>Your role can read orders, not change them.</Notice>
          )}
          <Panel title="What was ordered">
            <OrderLines
              lines={lines.map((l) => ({ ...l, eachKobo: l.unitKobo + l.designFeeKobo, designed: l.designId !== null }))}
            />
            <ul className={styles.skus}>
              {lines.map((l) => (
                <li key={l.id}>
                  <b className="numeric">{l.quantity}</b> × {l.sku}
                </li>
              ))}
            </ul>
            {lines.some((l) => l.designId) && (
              <div className={styles.artwork}>
                <h3>To print</h3>
                {artwork.length > 0 ? (
                  <ul>
                    {artwork.map((a) => (
                      <li key={a.url}>
                        {/* A signed link to a private picture, so it must not be copied to an image cache. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.url} alt={`Artwork for the ${a.side} of ${a.piece}`} />
                        <a href={a.url} download>
                          {a.piece}, {a.side}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={panel.quiet}>The artwork is hidden from made-up staff.</p>
                )}
              </div>
            )}
            <Totals totals={order.totals} tax={order.tax} code={order.code} label={order.paidAt ? 'Paid' : 'To pay'} />
          </Panel>
        </div>
        <div className={panel.stack}>
          <Panel title="Where it goes">
            <address className={styles.address}>
              <strong>{order.name}</strong>
              {address.street}
              <br />
              {address.city}, {address.state}
              {address.note && <em>{address.note}</em>}
              <span>{order.phone}</span>
              <span>{order.email}</span>
            </address>
            <p>
              {order.delivery.name}, arrives {formatWindow({ from: order.etaFrom, to: order.etaTo })}
            </p>
          </Panel>
          <Panel title="What happened">
            <ol className={styles.events}>
              {order.events.toReversed().map((e) => (
                <li key={e.id}>
                  <strong>{e.message}</strong>
                  <span>
                    {formatMoment(e.at)}, {e.actor}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
