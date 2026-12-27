import Link from 'next/link';
import { Badge } from '@/components/ui';
import type { VariantRow } from '@/domain/shop/contract';
import panel from '../../parts/Panel.module.css';
import styles from '../../parts/Table.module.css';

export function LowStock({ rows }: { rows: readonly VariantRow[] }) {
  if (rows.length === 0) return <p className={panel.quiet}>Everything has more than five left.</p>;
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Piece</th>
            <th scope="col">SKU</th>
            <th scope="col" data-number>
              Left to sell
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => {
            const left = v.stock - v.reserved;
            return (
              <tr key={v.id}>
                <th scope="row">
                  <Link href={`/admin/products/${v.productId}`}>{v.product}</Link>
                  <small>
                    {v.color}, {v.size}
                  </small>
                </th>
                <td data-label="SKU">{v.sku}</td>
                <td data-label="Left to sell" data-number>
                  {left > 0 ? left : <Badge tone="alert">Sold out</Badge>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
