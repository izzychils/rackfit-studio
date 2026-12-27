import Link from 'next/link';
import { Badge } from '@/components/ui';
import type { OrderSummary } from '@/domain/shop/contract';
import { formatWindow } from '@/domain/shop/delivery';
import { formatKobo } from '@/domain/shop/money';
import { formatMoment } from '../../parts/format';
import { OrderBadge } from '../../parts/StatusBadge';
import styles from '../../parts/Table.module.css';

export function OrderTable({ rows, loading = false }: { rows: readonly OrderSummary[]; loading?: boolean }) {
  return (
    <div className={styles.wrap} data-loading={loading}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Order</th>
            <th scope="col">Buyer</th>
            <th scope="col">Where it is</th>
            <th scope="col">Arrives</th>
            <th scope="col" data-number>
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>
              <th scope="row">
                <Link href={`/admin/orders/${o.id}`}>{o.number}</Link>
                <small>{formatMoment(o.createdAt)}</small>
              </th>
              <td data-label="Buyer">
                {o.name}, {o.pieces} {o.pieces === 1 ? 'piece' : 'pieces'}
              </td>
              <td data-label="Where it is">
                <span>
                  <OrderBadge order={o} /> {o.practice && <Badge>Practice</Badge>}
                </span>
              </td>
              <td data-label="Arrives">{formatWindow({ from: o.etaFrom, to: o.etaTo })}</td>
              <td data-label="Total" data-number>
                {formatKobo(o.totalKobo)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
