import type { Product } from '@/domain/catalog/schema';

const NOTE = {
  none: 'No stretch.',
  low: 'A little stretch.',
  high: 'Stretches easily.',
  unknown: 'Stretch not stated.',
} as const;

/** What the seller said about stretch. Silence is reported, not guessed at. */
export const stretchNote = (product: Product): string => NOTE[product.stretch ?? 'unknown'];
