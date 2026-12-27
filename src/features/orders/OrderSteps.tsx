import type { Order, OrderStatus } from '@/domain/shop/order';
import styles from './OrderSteps.module.css';
import { historyOf } from './words';

const STEPS: readonly { id: OrderStatus; label: string }[] = [
  { id: 'processing', label: 'Placed' },
  { id: 'paid', label: 'Paid' },
  { id: 'shipped', label: 'On its way' },
  { id: 'delivered', label: 'Delivered' },
];

const when = (at: string) =>
  new Date(at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** How far along it is, then everything that happened, newest first. */
export function OrderSteps({ order }: { order: Order }) {
  const at = STEPS.findIndex((s) => s.id === order.status);
  return (
    <section className={styles.steps} aria-label="Progress">
      {at >= 0 && (
        <ol className={styles.line}>
          {STEPS.map((step, i) => (
            <li key={step.id} data-done={i <= at} aria-current={i === at ? 'step' : undefined}>
              {step.label}
            </li>
          ))}
        </ol>
      )}
      <ul className={styles.events}>
        {historyOf(order).map((e) => (
          <li key={e.text}>
            <time dateTime={e.at}>{when(e.at)}</time>
            <span>{e.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
