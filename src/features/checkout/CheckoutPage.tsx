'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Button, ButtonLink, Card, EmptyState, Skeleton, TextArea } from '@/components/ui';
import { addressSchema } from '@/domain/shop/account';
import { AddressFields, addressIn } from '@/features/auth/AddressFields';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import { useCart } from '@/features/cart/store';
import { Totals } from '@/features/cart/Totals';
import { orderApi } from '@/features/orders/api';
import { ApiFailure, newKey } from '@/lib/api';
import { isClean, mistakesFrom, mistakesIn, type Mistakes } from '@/lib/form';
import styles from './Checkout.module.css';
import { OrderLines } from './OrderLines';

/** What was shown is not true any more, so the cart has to be read again. */
const STALE = new Set(['CART_CHANGED', 'PRICE_CHANGED', 'SOLD_OUT', 'NOT_ENOUGH', 'UNAVAILABLE']);

export function CheckoutPage() {
  const router = useRouter();
  const account = useAccount();
  const { cart, guest, basket, failure, load } = useCart();
  const [mistakes, setMistakes] = useState<Mistakes>({});
  const [paying, setPaying] = useState(false);
  /** One key for one total. Pressing again after a lost answer is still the same order. */
  const pressed = useRef<{ total: number; key: string } | null>(null);

  if (account === null)
    return (
      <SignInFirst icon="lock" title="Sign in to check out">
        Your order lives in your account, so you can always find it again.
        {guest && cart && cart.count > 0 && ' Everything in your cart comes with you.'}
      </SignInFirst>
    );
  if (!cart || !account)
    return failure ? (
      <EmptyState icon="alert" title="The checkout did not load" action={<Button onClick={() => void load()}>Try again</Button>}>
        {failure}
      </EmptyState>
    ) : (
      <Skeleton height={320} />
    );
  if (cart.lines.length === 0)
    return (
      <EmptyState
        icon="cart"
        title="There is nothing to pay for yet"
        action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}
      >
        Add a piece or a whole outfit first.
      </EmptyState>
    );

  const pay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const address = addressIn(form);
    const found = mistakesIn(addressSchema, address);
    setMistakes(found);
    if (!isClean(found)) return form.querySelector<HTMLElement>(`[name="${Object.keys(found)[0]}"]`)?.focus();
    if (pressed.current?.total !== cart.total) pressed.current = { total: cart.total, key: newKey() };
    const note = String(new FormData(form).get('note') ?? '').trim();
    setPaying(true);
    try {
      const { order, payAt } = await orderApi.place({
        address: addressSchema.parse(address),
        expected_total: cart.total,
        idempotency_key: pressed.current.key,
        ...(note && { customer_note: note }),
      });
      // Paystack can be down. The order stands, and its own page has a way to pay.
      if (payAt) window.location.assign(payAt);
      else router.push(`/orders/${order.id}`);
      return;
    } catch (error) {
      const code = error instanceof ApiFailure ? error.code : null;
      if (code === 'CART_EMPTY') return router.push('/cart');
      setMistakes(mistakesFrom(error));
      if (code && STALE.has(code)) {
        // What comes next is a new order for a new total, not a second try at the old one.
        pressed.current = null;
        await load();
      }
    }
    setPaying(false);
  };

  return (
    <form className={styles.page} onSubmit={(e) => void pay(e)} noValidate>
      <div className={styles.form}>
        <section>
          <h2>Where should it go?</h2>
          <AddressFields
            start={account.address ?? { name: account.name, phone: account.phone }}
            mistakes={mistakes}
            onFix={(field) => mistakes[field] && setMistakes((m) => ({ ...m, [field]: undefined }))}
          />
          <TextArea label="Anything the courier should know? (optional)" name="note" rows={2} maxLength={300} />
        </section>
      </div>
      <Card className={styles.summary!}>
        <h2>Your order</h2>
        <OrderLines lines={cart.lines} currency={cart.currency} />
        <Totals sums={cart} label="You pay" />
        {basket.length > 0 && (
          <p className={styles.notice} role="status">
            {basket.map((i) => i.name).join(' and ')} could not come along. <Link href="/cart">See why in your cart</Link>
          </p>
        )}
        {!cart.ready && (
          <p className={styles.notice} role="status">
            {cart.lines.some((l) => l.problem) ? (
              <>
                Something in your cart cannot be bought right now. <Link href="/cart">Change your cart</Link>
              </>
            ) : (
              'The shop is not taking orders yet, because it has not set a delivery fee. Your cart is safe.'
            )}
          </p>
        )}
        {mistakes['form'] && (
          <p className={styles.problem} role="alert">
            {mistakes['form']}
          </p>
        )}
        <Button type="submit" size="large" block icon="lock" disabled={paying || !cart.ready}>
          {paying ? 'Opening the payment page…' : 'Pay with Paystack'}
        </Button>
        <p className={styles.quiet}>
          You pay on Paystack’s own page, and RackFit never sees your card. We hold your pieces for an hour while you do.
        </p>
      </Card>
    </form>
  );
}
