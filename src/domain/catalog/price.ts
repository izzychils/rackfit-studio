import type { Product } from './schema.ts';

/** Whole amounts drop the cents: "$148", "$148.50". */
export function formatPrice({ amount, currency }: Pick<Product['price'], 'amount' | 'currency'>): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    // "₦45,000", not "NGN 45,000".
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** Whether any of these still has a price we made up. The shop has to say so. */
export const anySamplePrice = (products: readonly Pick<Product, 'price'>[]): boolean => products.some((p) => p.price.placeholder);

/** What several pieces cost together, or null when they are not all in one currency. */
export function totalPrice(prices: readonly Product['price'][]): Product['price'] | null {
  const first = prices[0];
  if (!first || prices.some((p) => p.currency !== first.currency)) return null;
  return {
    amount: prices.reduce((sum, p) => sum + p.amount, 0),
    currency: first.currency,
    placeholder: prices.some((p) => p.placeholder),
  };
}
