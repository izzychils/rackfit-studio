import { formatPrice } from '@/domain/catalog/price';
import styles from './Totals.module.css';

interface TotalsProps {
  sums: { currency: string; subtotal: number; deliveryFee: number | null; total: number };
  /** What the last line is called. */
  label?: string;
  /** Said in place of a delivery fee that is not known yet. */
  delivery?: string;
}

/** A total and what it is made of. The shop did the sums, except for a guest's basket. */
export function Totals({ sums: { currency, subtotal, deliveryFee, total }, label = 'Total', delivery }: TotalsProps) {
  const money = (amount: number) => formatPrice({ amount, currency });
  return (
    <div className={styles.totals}>
      <dl>
        <div>
          <dt>Pieces</dt>
          <dd className="numeric">{money(subtotal)}</dd>
        </div>
        {(deliveryFee !== null || delivery) && (
          <div>
            <dt>Delivery</dt>
            <dd className="numeric">{deliveryFee === null ? delivery : deliveryFee === 0 ? 'Free' : money(deliveryFee)}</dd>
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
