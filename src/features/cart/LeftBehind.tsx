import { Button } from '@/components/ui';
import { variantKey } from '@/domain/shop/cart';
import styles from './LeftBehind.module.css';
import { useCartStore } from './store';

/** Pieces from before signing in that the shop would not take. They wait here until somebody decides. */
export function LeftBehind() {
  const { basket, busy, retry, forget } = useCartStore();
  if (basket.length === 0) return null;
  return (
    <section className={styles.left} aria-labelledby="left-behind">
      <h2 id="left-behind">
        {basket.length === 1
          ? 'One piece did not make it into your cart'
          : `${basket.length} pieces did not make it into your cart`}
      </h2>
      <ul>
        {basket.map((item) => (
          <li key={variantKey(item)}>
            <span>
              <b>{item.name}</b> {item.refused ?? 'The shop did not answer in time.'}
            </span>
            <button type="button" onClick={() => forget(item)} aria-label={`Remove ${item.name}`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <Button tone="secondary" size="small" disabled={busy !== null} onClick={() => void retry()}>
        {busy === 'all' ? 'Asking the shop…' : 'Try again'}
      </Button>
    </section>
  );
}
