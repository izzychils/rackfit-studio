'use client';

import { Button, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import styles from './CartPage.module.css';
import { CartRow } from './CartRow';
import { useCart } from './store';
import { Totals } from './Totals';

export function CartPage() {
  const account = useAccount();
  const { cart, busy, failure, load, setQuantity } = useCart();

  if (account === null)
    return (
      <SignInFirst icon="cart" title="Sign in to see your cart">
        Your cart lives in your account, so it is the same on every device.
      </SignInFirst>
    );

  if (!cart && failure)
    return (
      <EmptyState icon="alert" title="The cart did not load" action={<Button onClick={() => void load()}>Try again</Button>}>
        {failure} Nothing in it has been lost.
      </EmptyState>
    );
  if (!cart)
    return (
      <div className={styles.loading} role="status" aria-label="Loading your cart">
        <Skeleton height={104} />
        <Skeleton height={104} />
      </div>
    );
  if (cart.lines.length === 0)
    return (
      <EmptyState
        icon="cart"
        title="Your cart is empty"
        action={
          <div className={styles.ways}>
            <ButtonLink href="/shop">Browse the shop</ButtonLink>
            <ButtonLink href="/studio" tone="secondary">
              Dress the mannequin
            </ButtonLink>
          </div>
        }
      >
        Anything you add from the shop, the studio or the lookbook lands here.
      </EmptyState>
    );

  return (
    <div className={styles.page}>
      <div>
        {failure && (
          <p className={styles.failure} role="alert">
            {failure}
          </p>
        )}
        <ul className={styles.lines}>
          {cart.lines.map((line) => (
            <CartRow
              key={line.id}
              line={line}
              currency={cart.currency}
              busy={busy === line.id}
              onQuantity={(n) => void setQuantity(line, n)}
            />
          ))}
        </ul>
        <div className={styles.ways}>
          <ButtonLink href="/shop" tone="secondary" size="small">
            Keep shopping
          </ButtonLink>
          <ButtonLink href="/studio" tone="secondary" size="small" icon="figure">
            Back to your outfit
          </ButtonLink>
        </div>
      </div>
      <Card className={styles.summary!}>
        <h2>Your order</h2>
        <Totals sums={cart} />
        {cart.ready ? (
          <ButtonLink href="/checkout" size="large" block trailing="arrow">
            Check out
          </ButtonLink>
        ) : (
          <>
            <p className={styles.failure} role="status">
              {cart.lines.some((l) => l.problem)
                ? 'One of these cannot be bought right now. Change or remove it to go on.'
                : 'The shop is not taking orders yet, because it has not set a delivery fee. Your cart is safe.'}
            </p>
            <Button size="large" block disabled>
              Check out
            </Button>
          </>
        )}
        <p className={styles.quiet}>You pay on Paystack’s own page. RackFit never sees your card.</p>
      </Card>
    </div>
  );
}
