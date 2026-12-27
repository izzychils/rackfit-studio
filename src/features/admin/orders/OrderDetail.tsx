'use client';

import { Breadcrumbs, Button, Skeleton } from '@/components/ui';
import { formatPrice } from '@/domain/catalog/price';
import { stateLabel } from '@/domain/shop/states';
import { Totals } from '@/features/cart/Totals';
import { OrderLines } from '@/features/checkout/OrderLines';
import { orders, type AdminOrder } from '../api';
import { formatMoment } from '../parts/format';
import { Failed, Notice } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { OrderBadge } from '../parts/StatusBadge';
import { useAction, useResource } from '../use-resource';
import { NextStep } from './NextStep';
import styles from './OrderDetail.module.css';
import { PrivateNote } from './PrivateNote';
import { Refund } from './Refund';

export function OrderDetail({ id }: { id: string }) {
  const { data: order, error, reload } = useResource(id, () => orders.get(id));
  const settle = useAction();
  const trail = [{ label: 'Orders', href: '/admin/orders' }];
  if (!order)
    return (
      <>
        <Breadcrumbs trail={trail} here="Order" />
        {error ? <Failed error={error} onRetry={reload} /> : <Skeleton height={420} />}
      </>
    );
  const { address, customer, currency } = order;
  const phone = address.phone || customer?.phone;
  return (
    <>
      <Breadcrumbs trail={trail} here={order.number} />
      <PageHead title={order.number} lead={`Placed ${formatMoment(order.createdAt)}`}>
        <OrderBadge order={order} />
      </PageHead>
      {error && <Failed error={error} onRetry={reload} />}
      {order.attention && (
        <Notice
          tone="alert"
          action={
            <Button
              tone="secondary"
              size="small"
              disabled={settle.busy}
              onClick={() =>
                void settle.run(() => orders.change(order.id, { attention_resolved: true })).then((done) => done && reload())
              }
            >
              It is sorted
            </Button>
          }
        >
          {order.attention}
        </Notice>
      )}
      {settle.error && <Failed error={settle.error} />}
      <div className={panel.split}>
        <div className={panel.stack}>
          <NextStep key={order.status} order={order} onChange={reload} />
          <Panel title="What was ordered">
            <OrderLines lines={order.lines} currency={currency} />
            <Totals sums={order} label={order.paidAt ? 'Paid' : 'To pay'} />
          </Panel>
          <PrivateNote key={order.adminNote} order={order} onChange={reload} />
        </div>
        <div className={panel.stack}>
          <Panel title="Where it goes">
            <address className={styles.address}>
              <strong>{address.name || customer?.name}</strong>
              {address.street}
              <br />
              {address.city}, {stateLabel(address.state)}
              {phone && <span>{phone}</span>}
              {customer?.email && <span>{customer.email}</span>}
            </address>
            {order.note && (
              <p>
                <strong>They wrote:</strong> {order.note}
              </p>
            )}
          </Panel>
          <Panel title="Payments">
            {order.payments.length === 0 ? (
              <p className={panel.quiet}>Nothing has been paid.</p>
            ) : (
              <ul className={styles.events}>
                {order.payments.map((p) => (
                  <li key={p.reference}>
                    <strong>
                      {p.amount !== null && `${formatPrice({ amount: p.amount, currency })}, `}
                      {p.status ?? 'started'}
                    </strong>
                    <span>
                      {p.reference}
                      {p.at && `, ${formatMoment(p.at)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {order.payments.length > 0 && <Refund key={String(order.refund)} order={order} onChange={reload} />}
          </Panel>
          <Panel title="What happened">
            <ol className={styles.events}>
              {happened(order).map(([what, when]) => (
                <li key={what}>
                  <strong>{what}</strong>
                  <span>{formatMoment(when)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}

const WHO = {
  unpaid: 'Cancelled, because nobody paid in time',
  customer: 'Cancelled by the customer',
  admin: 'Cancelled by the shop',
};

/** Newest first. */
function happened(o: AdminOrder): [what: string, when: string][] {
  const cancelled = WHO[o.cancelReason as keyof typeof WHO] ?? 'Cancelled';
  const steps: [string, string | null][] = [
    ['Placed', o.createdAt],
    ['Paid', o.paidAt],
    ['Sent out', o.shippedAt],
    ['Delivered', o.deliveredAt],
    [cancelled, o.cancelledAt],
    ['Refund written down', o.refundedAt],
  ];
  return steps.filter((s): s is [string, string] => s[1] !== null).sort((a, b) => b[1].localeCompare(a[1]));
}
