import { formatPrice } from '@/domain/catalog/price';
import { LinePicture } from '@/features/cart/CartRow';
import styles from './OrderLines.module.css';

interface Line {
  productId: string;
  colorId: string;
  name: string;
  color: string;
  size: string;
  picture: string | null;
  quantity: number;
  unitPrice: number | null;
}

/** The pieces in an order, small. Used beside the form, on the receipt and in the dashboard. */
export function OrderLines({ lines, currency }: { lines: readonly Line[]; currency: string }) {
  return (
    <ul className={styles.lines}>
      {lines.map((l) => (
        <li key={`${l.productId}.${l.colorId}.${l.size}`}>
          <span className={styles.picture}>
            <LinePicture {...l} />
          </span>
          <span className={styles.what}>
            <strong>{l.name}</strong>
            {l.color}, {l.size}
          </span>
          <span className={`${styles.price} numeric`}>
            {l.unitPrice !== null && formatPrice({ amount: l.unitPrice * l.quantity, currency })}
            {l.quantity > 1 && <small>{l.quantity} pieces</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
