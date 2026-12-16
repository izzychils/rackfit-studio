import type { Product } from './schema.ts';

/** Whole amounts drop the cents: "$148", "$148.50". */
export function formatPrice({ amount, currency }: Product['price']): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
