export interface PaymentRequest {
  reference: string;
  email: string;
  amountKobo: number;
  currency: string;
  /** Where the shopper comes back to, on this site. */
  returnUrl: string;
  orderNumber: string;
}

/** What the payment company says happened. Never what the browser says. */
export interface PaymentCheck {
  state: 'success' | 'failed' | 'open';
  reference: string;
  amountKobo: number;
  currency: string;
}

export interface PaymentProvider {
  readonly id: 'paystack' | 'practice';
  /** `practice` moves no money, and every order made with it says so. */
  readonly mode: 'live' | 'test' | 'practice';
  /** Returns the page where the shopper pays. */
  start(request: PaymentRequest): Promise<string>;
  check(reference: string): Promise<PaymentCheck>;
  /** Whether a message really came from the payment company. Read from the untouched bytes. */
  signed(body: Uint8Array, signature: string | null): boolean;
}
