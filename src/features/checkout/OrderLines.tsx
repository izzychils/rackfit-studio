import { formatKobo } from '@/domain/shop/money';
import { LinePicture } from '@/features/cart/CartRow';
import styles from './OrderLines.module.css';

interface Line {
  id: string;
  name: string;
  color: string;
  size: string;
  picture: string | null;
  quantity: number;
  /** For one, with any printing. */
  eachKobo: number;
  designed: boolean;
}

/** The pieces in an order, small. Used beside the form and on the receipt. */
export function OrderLines({ lines }: { lines: readonly Line[] }) {
  return (
    <ul className={styles.lines}>
      {lines.map((l) => (
        <li key={l.id}>
          <span className={styles.picture}>
            <LinePicture src={l.picture} />
          </span>
          <span className={styles.what}>
            <strong>{l.name}</strong>
            {l.color}, {l.size}
            {l.designed && <em>With your design</em>}
          </span>
          <span className={`${styles.price} numeric`}>
            {formatKobo(l.eachKobo * l.quantity)}
            {l.quantity > 1 && <small>{l.quantity} pieces</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
