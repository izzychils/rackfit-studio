import type { Order } from '@/domain/shop/order';

export const timeOf = (at: string): string => new Date(at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
export const dayOf = (at: string): string =>
  new Date(at).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' });

/** Placed, not paid, and not given up on. */
export const isWaiting = ({ status }: Pick<Order, 'status'>): boolean => status === 'processing';

/** What the shopper most wants to know, first. */
export function headlineFor({ status, payBefore, cancelReason, paid }: Order): { title: string; text: string } {
  switch (status) {
    case 'processing':
      return {
        title: 'Waiting for your payment',
        text: payBefore ? `We are holding your pieces until ${timeOf(payBefore)}.` : 'Pay to finish the order.',
      };
    case 'paid':
      return { title: 'Thank you, it is paid for', text: 'We are getting it ready. This page follows it from here.' };
    case 'shipped':
      return { title: 'It is on its way', text: 'The courier will call the number on the order.' };
    case 'delivered':
      return { title: 'Delivered', text: 'We hope it fits the way you pictured it.' };
    case 'cancelled':
      return {
        title: 'This order was cancelled',
        text:
          cancelReason === 'unpaid'
            ? paid
              ? 'Your payment came in after the hour was up, and the pieces had gone. We will be in touch about your money.'
              : 'It was not paid for within an hour, so the pieces went back on the rail.'
            : cancelReason === 'customer'
              ? 'You cancelled it. The pieces went back on the rail.'
              : 'The shop cancelled it. If you paid, we will be in touch about your money.',
      };
  }
}

/** Everything that has happened to an order, newest first. */
export function historyOf(o: Order): { at: string; text: string }[] {
  const steps: [string | null, string][] = [
    [o.createdAt, 'You placed the order'],
    [o.paidAt, 'Your payment came in'],
    [o.shippedAt, 'We sent it'],
    [o.deliveredAt, 'It was delivered'],
    [o.cancelledAt, 'The order was cancelled'],
    [o.refundedAt, 'Your money was sent back'],
  ];
  return steps.flatMap(([at, text]) => (at ? [{ at, text }] : [])).sort((a, b) => b.at.localeCompare(a.at));
}
