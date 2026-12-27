import { toKobo, toNaira } from '@/domain/shop/money';

/** "12,500.50" as kobo, or null when it is not an amount. */
export function readNaira(text: string): number | null {
  const plain = text.replace(/[₦,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(plain)) return null;
  return toKobo(Number(plain));
}

export const nairaText = (kobo: number): string => String(toNaira(kobo));
