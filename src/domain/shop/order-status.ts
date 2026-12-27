/**
 * Two questions, two answers: has it been paid for, and where is it. Keeping
 * them apart means a parcel can never look paid because somebody packed it.
 */
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'expired', 'review'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ORDER_STATUSES = ['waiting', 'new', 'processing', 'dispatched', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: 'Waiting for payment',
  paid: 'Paid',
  failed: 'Payment failed',
  expired: 'Expired unpaid',
  review: 'Paid late, needs a check',
};

export const ORDER_LABEL: Record<OrderStatus, string> = {
  waiting: 'Not started',
  new: 'Order received',
  processing: 'Being prepared',
  dispatched: 'On its way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const NEXT: Record<OrderStatus, readonly OrderStatus[]> = {
  // Only a confirmed payment moves an order out of here.
  waiting: [],
  new: ['processing', 'cancelled'],
  processing: ['dispatched', 'cancelled'],
  dispatched: ['delivered'],
  delivered: [],
  cancelled: [],
};

/** The steps staff may take from here. Nothing moves before it is paid for. */
export const nextSteps = (payment: PaymentStatus, status: OrderStatus): readonly OrderStatus[] =>
  payment === 'paid' ? NEXT[status] : [];

/** Whether the shopper may try to pay again. */
export const canRetry = (payment: PaymentStatus): boolean =>
  payment === 'pending' || payment === 'failed' || payment === 'expired';
