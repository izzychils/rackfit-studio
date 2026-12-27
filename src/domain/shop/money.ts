/**
 * Money is a whole number of kobo everywhere behind the shop window. Naira with
 * decimals only exists on screen, so nothing is ever lost to rounding.
 */
export const CURRENCY = 'NGN';
export const KOBO = 100;

export const toKobo = (naira: number): number => Math.round(naira * KOBO);
export const toNaira = (kobo: number): number => kobo / KOBO;

const whole = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: CURRENCY,
  currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 0,
});
const exact = new Intl.NumberFormat('en-NG', { style: 'currency', currency: CURRENCY, currencyDisplay: 'narrowSymbol' });

/** "₦12,000", or "₦12,000.50" when there are kobo to show. */
export const formatKobo = (kobo: number): string => (kobo % KOBO === 0 ? whole : exact).format(toNaira(kobo));
