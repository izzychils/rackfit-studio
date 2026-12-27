import { availabilityOf, availabilityText } from '@/domain/catalog/stock';
import styles from './StockNote.module.css';

/** "In stock", "Only 2 left" or "Sold out". Says nothing while the shop has not counted. */
export function StockNote({ left }: { left: number | undefined }) {
  const state = availabilityOf(left);
  if (state === 'unknown') return null;
  return (
    <span className={styles.note} data-state={state}>
      {availabilityText(left)}
    </span>
  );
}
