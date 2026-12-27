import type { CheckoutInfo } from '@/domain/shop/contract';
import styles from './Checkout.module.css';

const NOTE = {
  live: 'You pay on Paystack’s own page. RackFit never sees your card.',
  test: 'Paystack is in test mode. Use one of their test cards: no money moves.',
  practice: 'Paystack is not connected on this site yet. The next page is a practice one, and no money moves.',
  off: 'Paying is not switched on for this site yet. Your cart is safe.',
} as const;

/** Says plainly whether real money is involved. */
export function PaymentNote({ info }: { info: CheckoutInfo | null }) {
  if (!info) return null;
  return (
    <p className={info.payments === 'live' ? styles.quiet : styles.notice}>
      {NOTE[info.payments]}
      {info.temporary && ' This site is running without a database, so orders are forgotten when it restarts.'}
    </p>
  );
}
