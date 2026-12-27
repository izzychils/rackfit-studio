import { formatPrice } from '@/domain/catalog/price';
import styles from './Totals.module.css';

interface TotalsProps {
  sums: { currency: string; subtotal: number; deliveryFee: number | null; total: number };
  /** What the last line is called. */
  label?: string;
}

/** A total and what it is made of. The shop did the sums. */
export function Totals({ sums: { currency, subtotal, deliveryFee, total }, label = 'Total' }: TotalsProps) {
  const money = (amount: number) => formatPrice({ amount, currency });
  return (
    <div className={styles.totals}>
      <dl>
        <div>
          <dt>Pieces</dt>
          <dd className="numeric">{money(subtotal)}</dd>
        </div>
        {deliveryFee !== null && (
          <div>
            <dt>Delivery</dt>
            <dd className="numeric">{deliveryFee === 0 ? 'Free' : money(deliveryFee)}</dd>
          </div>
        )}
        <div data-last>
          <dt>{label}</dt>
          <dd className="numeric">{money(total)}</dd>
        </div>
      </dl>
    </div>
  );
}
