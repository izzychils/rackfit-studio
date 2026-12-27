import { formatPrice } from '@/domain/catalog/price';

/** "₦45,000.50" as an amount, or null when it is not one. */
export function readAmount(text: string): number | null {
  const plain = text.replace(/[₦,\s]/g, '');
  return /^\d{1,10}(\.\d{1,2})?$/.test(plain) ? Number(plain) : null;
}

export const naira = (amount: number): string => formatPrice({ amount, currency: 'NGN' });
