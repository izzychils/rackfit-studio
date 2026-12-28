'use client';

import { Button, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAuth } from '@/features/auth/store';
import { signInPath } from '@/features/auth/way-back';
import styles from './CartPage.module.css';
import { CartRow } from './CartRow';
import { LeftBehind } from './LeftBehind';
import { useCart } from './store';
import { Totals } from './Totals';

export function CartPage() {
  const trouble = useAuth((s) => s.trouble);
  const { cart, guest, basket, busy, failure, load, setQuantity } = useCart();
  const empty = cart?.lines.length === 0;

  if (guest && empty && trouble === 'lapsed')
    return (
      <SignInFirst icon="cart" title="Sign in to see your cart">
        You have been signed out. What was in your cart is still there.
      </SignInFirst>
    );
  const silent = guest && empty && trouble === 'no-answer';
  if (silent || (!cart && failure))
    return (
      <EmptyState icon="alert" title="The cart did not load" action={<Button onClick={() => void load()}>Try again</Button>}>
        {failure ?? 'The shop is not answering.'} Nothing in it has been lost.
      </EmptyState>
    );
  if (!cart)
    return (
      <div className={styles.loading} role="status" aria-label="Loading your cart">
        <Skeleton height={104} />
        <Skeleton height={104} />
      </div>
    );
  if (empty && (guest || basket.length === 0))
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
            {guest && (
              <ButtonLink href={signInPath('/cart')} tone="secondary">
                Sign in
              </ButtonLink>
            )}
          </div>
        }
      >
        Anything you add from the shop, the studio or the lookbook lands here.
        {guest && ' You do not need an account until you pay. If you have one, sign in to see what you saved in it.'}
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
        {guest && trouble === 'lapsed' && (
          <p className={styles.quiet} role="status">
            You have been signed out, so this is only what you added since. Sign in and the rest is back.
          </p>
        )}
        {!guest && <LeftBehind />}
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
        <Totals sums={cart} {...(guest && { label: 'So far', delivery: 'Added at checkout' })} />
        {cart.ready ? (
          <ButtonLink href={guest ? signInPath('/checkout') : '/checkout'} size="large" block trailing="arrow">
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
        <p className={styles.quiet}>
          {guest
            ? 'You sign in or make an account at the next step, and these pieces come with you. You pay on Paystack’s own page.'
            : 'You pay on Paystack’s own page. RackFit never sees your card.'}
        </p>
      </Card>
    </div>
  );
}
