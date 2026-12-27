'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, ButtonLink, Card, EmptyState, Skeleton, TextArea, TextField } from '@/components/ui';
import type { CheckoutInfo } from '@/domain/shop/contract';
import { NIGERIAN_STATES } from '@/domain/shop/states';
import { useAccount } from '@/features/auth/store';
import { checkoutApi, newKey } from '@/features/cart/api';
import { useCart } from '@/features/cart/store';
import { Totals } from '@/features/cart/Totals';
import { ApiFailure } from '@/lib/api';
import styles from './Checkout.module.css';
import { DeliveryChoices } from './DeliveryChoices';
import { DiscountCode } from './DiscountCode';
import { mistakesIn, toRequest, useDetails, type Field } from './form';
import { OrderLines } from './OrderLines';
import { PaymentNote } from './PaymentNote';
import { useQuote } from './use-quote';

/** The parts of a paid-for total that may have moved since it was shown. */
const STALE = new Set(['QUOTE_CHANGED', 'QUOTE_EXPIRED', 'CART_CHANGED']);

export function CheckoutPage() {
  const router = useRouter();
  const account = useAccount();
  const { cart, failure: cartFailure, load } = useCart();
  const { details, set, fillFrom } = useDetails();
  const [info, setInfo] = useState<CheckoutInfo | null>(null);
  const [deliveryId, setDeliveryId] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState<Partial<Record<Field, string>>>({});
  const [paying, setPaying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pressed = useRef<{ quoteId: string; key: string } | null>(null);
  const { quote, busy, failure, notice, setNotice, refresh } = useQuote(details.state, deliveryId, code, cart?.version);

  useEffect(() => {
    if (account) fillFrom(account);
  }, [account, fillFrom]);
  useEffect(() => {
    checkoutApi.info().then(setInfo, () => setInfo(null));
  }, []);

  if (cart?.lines.length === 0)
    return (
      <EmptyState
        icon="cart"
        title="There is nothing to pay for yet"
        action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}
      >
        Add a piece or a whole outfit first.
      </EmptyState>
    );
  if (!cart)
    return cartFailure ? (
      <EmptyState icon="alert" title="The checkout did not load" action={<Button onClick={() => void load()}>Try again</Button>}>
        {cartFailure}
      </EmptyState>
    ) : (
      <Skeleton height={320} />
    );

  const field = (name: Field) => ({
    name,
    value: details[name],
    error: mistakes[name],
    onChange: (e: { currentTarget: { value: string } }) => {
      set(name, e.currentTarget.value);
      if (mistakes[name]) setMistakes((m) => ({ ...m, [name]: undefined }));
    },
  });

  const pay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const found = mistakesIn(details);
    setMistakes(found);
    setProblem(null);
    const first = Object.keys(found)[0];
    if (first) return void form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    if (!quote) return;
    // One press for one total is one order, even if the answer gets lost and it is pressed again.
    if (pressed.current?.quoteId !== quote.id) pressed.current = { quoteId: quote.id, key: newKey() };
    setPaying(true);
    setNotice(null);
    try {
      const { url } = await checkoutApi.pay({ quoteId: quote.id, key: pressed.current.key, ...toRequest(details) });
      window.location.assign(url);
      return;
    } catch (error) {
      const failed = error instanceof ApiFailure ? error : new ApiFailure(0, 'Something went wrong. Nothing was charged.');
      if (failed.code === 'CART_EMPTY') return router.push('/cart');
      for (const f of failed.fields) setMistakes((m) => ({ ...m, [f.field.split('.').at(-1) as Field]: f.message }));
      setProblem(failed.message);
      if (failed.code && STALE.has(failed.code)) await refresh();
      if (failed.code === 'VARIANT_UNAVAILABLE' || failed.code === 'NOT_ENOUGH_STOCK' || failed.code === 'CART_CHANGED')
        await load();
    }
    setPaying(false);
  };

  return (
    <form className={styles.page} onSubmit={(e) => void pay(e)} noValidate>
      <div className={styles.form}>
        <section>
          <h2>Who is it for?</h2>
          {account === null && (
            <p className={styles.quiet}>
              No account needed. <Link href="/sign-in?next=/checkout">Sign in</Link> to keep the order in your account.
            </p>
          )}
          <div className={styles.fields}>
            <TextField label="Full name" autoComplete="name" {...field('name')} />
            <TextField label="Email" type="email" autoComplete="email" inputMode="email" {...field('email')} />
            <TextField
              label="Phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="0803 123 4567"
              hint="For the courier"
              {...field('phone')}
            />
          </div>
        </section>
        <section>
          <h2>Where should it go?</h2>
          <div className={styles.fields}>
            <TextField label="Street address" autoComplete="street-address" className={styles.wide!} {...field('street')} />
            <TextField label="Town or city" autoComplete="address-level2" {...field('city')} />
            <div className={styles.state}>
              <label htmlFor="state">State</label>
              <select
                id="state"
                autoComplete="address-level1"
                aria-invalid={Boolean(mistakes.state)}
                {...{ ...field('state'), error: undefined }}
              >
                <option value="">Choose a state</option>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {mistakes.state && <p role="alert">{mistakes.state}</p>}
            </div>
            <div className={styles.wide}>
              <TextArea label="Anything the courier should know? (optional)" rows={2} {...field('note')} />
            </div>
          </div>
        </section>
        <section aria-live="polite">
          {quote ? (
            <DeliveryChoices choices={quote.choices} value={quote.delivery.id} onChange={setDeliveryId} />
          ) : failure ? (
            <p className={styles.problem} role="alert">
              {failure.message}{' '}
              {failure.retryable && (
                <button type="button" onClick={() => void refresh()}>
                  Try again
                </button>
              )}
            </p>
          ) : (
            <p className={styles.quiet}>{busy ? 'Working out delivery…' : 'Choose a state to see delivery prices and dates.'}</p>
          )}
          {quote && quote.makingDays > 0 && (
            <p className={styles.quiet}>
              The dates include {quote.makingDays} working {quote.makingDays === 1 ? 'day' : 'days'} to print your design.
            </p>
          )}
        </section>
      </div>

      <Card className={styles.summary!}>
        <h2>Your order</h2>
        <OrderLines
          lines={(quote?.lines ?? cart.lines).map((l) => ({
            ...l,
            picture: l.design?.preview ?? l.picture,
            eachKobo: l.unitKobo + (l.design?.feeKobo ?? 0),
            designed: l.design !== null,
          }))}
        />
        <DiscountCode code={quote?.code ?? null} problem={quote?.codeProblem ?? null} onUse={setCode} />
        <div className={styles.sums} aria-busy={busy}>
          {quote ? (
            <Totals totals={quote.totals} tax={quote.tax} code={quote.code} label="You pay" />
          ) : (
            <Totals totals={cart} label="Before delivery" />
          )}
        </div>
        {notice && (
          <p className={styles.notice} role="alert">
            {notice}
          </p>
        )}
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
        <Button
          type="submit"
          size="large"
          block
          icon="lock"
          disabled={paying || busy || info?.payments === 'off' || (!quote && details.state !== '')}
        >
          {paying ? 'Opening the payment page…' : info?.payments === 'practice' ? 'Go to practice payment' : 'Pay with Paystack'}
        </Button>
        <PaymentNote info={info} />
      </Card>
    </form>
  );
}
