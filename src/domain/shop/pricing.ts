/** One line of a cart, as the shop's own records price it. */
export interface PricedLine {
  unitKobo: number;
  /** Added to every piece that carries a design. */
  designFeeKobo: number;
  quantity: number;
}

export interface Discount {
  code: string;
  /** Whole percent off the pieces, or a fixed amount. One of the two is 0. */
  percent: number;
  amountKobo: number;
  /** Smallest subtotal it works on. */
  minimumKobo: number;
}

export interface Totals {
  subtotalKobo: number;
  customisationKobo: number;
  discountKobo: number;
  shippingKobo: number;
  taxKobo: number;
  totalKobo: number;
}

/** VAT is written per ten thousand, so 750 is 7.5%. Nigerian shop prices already include it. */
export interface TaxRule {
  basisPoints: number;
  included: boolean;
}

export const lineTotal = (l: PricedLine): number => (l.unitKobo + l.designFeeKobo) * l.quantity;

export function discountFor(discount: Discount | null, subtotalKobo: number): number {
  if (!discount || subtotalKobo < discount.minimumKobo) return 0;
  const off = Math.floor((subtotalKobo * discount.percent) / 100) + discount.amountKobo;
  return Math.min(off, subtotalKobo);
}

/** What it all comes to, in kobo. The only place a total is worked out. */
export function totalsOf(lines: readonly PricedLine[], shippingKobo: number, discount: Discount | null, tax: TaxRule): Totals {
  const subtotalKobo = lines.reduce((sum, l) => sum + l.unitKobo * l.quantity, 0);
  const customisationKobo = lines.reduce((sum, l) => sum + l.designFeeKobo * l.quantity, 0);
  const discountKobo = discountFor(discount, subtotalKobo);
  const goods = subtotalKobo + customisationKobo - discountKobo;
  const taxKobo = tax.included
    ? Math.round((goods * tax.basisPoints) / (10_000 + tax.basisPoints))
    : Math.round((goods * tax.basisPoints) / 10_000);
  return {
    subtotalKobo,
    customisationKobo,
    discountKobo,
    shippingKobo,
    taxKobo,
    totalKobo: goods + shippingKobo + (tax.included ? 0 : taxKobo),
  };
}
