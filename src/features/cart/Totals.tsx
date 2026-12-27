import { formatKobo } from '@/domain/shop/money';
import styles from './Totals.module.css';

interface TotalsProps {
  totals: {
    subtotalKobo: number;
    customisationKobo: number;
    discountKobo?: number;
    shippingKobo?: number;
    taxKobo?: number;
    totalKobo?: number;
  };
  tax?: { basisPoints: number; included: boolean };
  code?: string | null;
  /** What the last line is called. */
  label?: string;
}

/** Every part of a total, in the order it is worked out. The server did the sums. */
export function Totals({ totals, tax, code, label = 'Total' }: TotalsProps) {
  const { subtotalKobo, customisationKobo, discountKobo = 0, shippingKobo, taxKobo = 0 } = totals;
  const last = totals.totalKobo ?? subtotalKobo + customisationKobo;
  return (
    <div className={styles.totals}>
      <dl>
        <Row name="Pieces" kobo={subtotalKobo} />
        {customisationKobo > 0 && <Row name="Printing your designs" kobo={customisationKobo} />}
        {discountKobo > 0 && <Row name={`Discount ${code ?? ''}`} kobo={-discountKobo} />}
        {shippingKobo !== undefined && <Row name="Delivery" kobo={shippingKobo} />}
        {tax && !tax.included && taxKobo > 0 && <Row name={`VAT, ${tax.basisPoints / 100}%`} kobo={taxKobo} />}
        <div data-last>
          <dt>{label}</dt>
          <dd className="numeric">{formatKobo(last)}</dd>
        </div>
      </dl>
      {tax?.included && taxKobo > 0 && (
        <p>
          Includes {formatKobo(taxKobo)} VAT at {tax.basisPoints / 100}%.
        </p>
      )}
    </div>
  );
}

function Row({ name, kobo }: { name: string; kobo: number }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className="numeric">{kobo === 0 ? 'Free' : formatKobo(kobo)}</dd>
    </div>
  );
}
