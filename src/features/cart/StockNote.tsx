import { availabilityOf, availabilityText } from '@/domain/shop/variant';
import styles from './StockNote.module.css';

/** "In stock", "Only 2 left" or "Sold out". `quiet` leaves out the good news. */
export function StockNote({ left, quiet = false }: { left: number | undefined; quiet?: boolean }) {
  const state = availabilityOf(left);
  if (quiet && state === 'in-stock') return null;
  return (
    <span className={styles.note} data-state={state}>
      {availabilityText(left)}
    </span>
  );
}
