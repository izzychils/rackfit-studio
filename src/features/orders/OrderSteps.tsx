import type { Order } from '@/domain/shop/contract';
import { ORDER_LABEL, type OrderStatus } from '@/domain/shop/order-status';
import styles from './OrderSteps.module.css';

const STEPS: readonly OrderStatus[] = ['new', 'processing', 'dispatched', 'delivered'];

const when = (at: string) =>
  new Date(at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** How far along it is, then everything that happened, newest first. */
export function OrderSteps({ order }: { order: Pick<Order, 'status' | 'events'> }) {
  const at = STEPS.indexOf(order.status);
  return (
    <section className={styles.steps} aria-label="Progress">
      {at >= 0 && (
        <ol className={styles.line}>
          {STEPS.map((step, i) => (
            <li key={step} data-done={i <= at} aria-current={i === at ? 'step' : undefined}>
              {ORDER_LABEL[step]}
            </li>
          ))}
        </ol>
      )}
      <ul className={styles.events}>
        {order.events.map((e) => (
          <li key={e.id}>
            <time dateTime={e.at}>{when(e.at)}</time>
            <span>{e.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
