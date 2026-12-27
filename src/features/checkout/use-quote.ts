import { useCallback, useEffect, useRef, useState } from 'react';
import type { Quote, QuoteRequest } from '@/domain/shop/contract';
import { checkoutApi } from '@/features/cart/api';
import { ApiFailure } from '@/lib/api';

interface QuoteState {
  quote: Quote | null;
  busy: boolean;
  failure: ApiFailure | null;
}

/** What changed between two totals, said to the shopper before they pay the new one. */
export function changeBetween(before: Quote | null, after: Quote): string | null {
  if (!before || before.state !== after.state || before.delivery.id !== after.delivery.id || before.code !== after.code)
    return null;
  if (before.totals.totalKobo !== after.totals.totalKobo) return 'The total has changed. Check it before you pay.';
  if (before.delivery.from !== after.delivery.from || before.delivery.to !== after.delivery.to)
    return 'The delivery dates have moved. Check them before you pay.';
  return null;
}

/**
 * A total from the server for this state, delivery and code. It is only good
 * for a few minutes, so a fresh one replaces it before it runs out.
 */
export function useQuote(state: string, deliveryId: string | null, code: string | null, cartVersion: number | undefined) {
  const [current, setCurrent] = useState<QuoteState>({ quote: null, busy: false, failure: null });
  const [notice, setNotice] = useState<string | null>(null);
  const latest = useRef(0);
  const last = useRef<Quote | null>(null);

  const refresh = useCallback(async (): Promise<Quote | null> => {
    if (!state) return null;
    const mine = ++latest.current;
    setCurrent((c) => ({ ...c, busy: true, failure: null }));
    try {
      const quote = await checkoutApi.quote({ state: state as QuoteRequest['state'], deliveryId, code });
      // A slow answer for an earlier choice must not replace a newer one.
      if (mine !== latest.current) return null;
      setNotice(changeBetween(last.current, quote));
      last.current = quote;
      setCurrent({ quote, busy: false, failure: null });
      return quote;
    } catch (error) {
      if (mine === latest.current) {
        last.current = null;
        setCurrent({
          quote: null,
          busy: false,
          failure: error instanceof ApiFailure ? error : new ApiFailure(0, 'Something went wrong. Try again.'),
        });
      }
      return null;
    }
  }, [state, deliveryId, code]);

  useEffect(() => {
    // Choosing a state is what asks for a price. Setting the busy flag here is the point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    // A change to the cart asks again, even though it is not part of the question.
  }, [refresh, cartVersion]);

  const expiresAt = current.quote?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const wait = Math.max(5_000, Date.parse(expiresAt) - Date.now() - 20_000);
    const timer = setTimeout(() => void refresh(), wait);
    return () => clearTimeout(timer);
  }, [expiresAt, refresh]);

  return { ...current, notice, setNotice, refresh };
}
