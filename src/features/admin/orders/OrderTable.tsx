import Link from 'next/link';
import { Badge } from '@/components/ui';
import { formatPrice } from '@/domain/catalog/price';
import type { AdminOrder } from '../api';
import { formatMoment } from '../parts/format';
import { OrderBadge } from '../parts/StatusBadge';
import styles from '../parts/Table.module.css';

export function OrderTable({ orders, loading }: { orders: readonly AdminOrder[]; loading: boolean }) {
  return (
    <div className={styles.wrap} data-loading={loading}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Order</th>
            <th scope="col">Customer</th>
            <th scope="col">Where it is</th>
            <th scope="col">Goes to</th>
            <th scope="col" data-number>
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const pieces = o.lines.reduce((sum, l) => sum + l.quantity, 0);
            return (
              <tr key={o.id}>
                <th scope="row">
                  <Link href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.number}</Link>
                  <small>{formatMoment(o.createdAt)}</small>
                </th>
                <td data-label="Customer">
                  {o.customer?.name ?? o.address.name}, {pieces} {pieces === 1 ? 'piece' : 'pieces'}
                </td>
                <td data-label="Where it is">
                  <span className={styles.badges}>
                    <OrderBadge order={o} />
                    {o.attention && <Badge tone="alert">Needs a look</Badge>}
                  </span>
                </td>
                <td data-label="Goes to">
                  {o.address.city}, {o.address.state}
                </td>
                <td data-label="Total" data-number>
                  {formatPrice({ amount: o.total, currency: o.currency })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
