import type { Order } from '@/domain/shop/contract';

/** What the shopper most wants to know, first. */
export function headlineFor({ paymentStatus, status, heldUntil }: Order): { title: string; text: string } {
  if (status === 'cancelled')
    return { title: 'This order was cancelled', text: 'If you paid, get in touch and we will sort it out.' };
  if (paymentStatus === 'paid') {
    if (status === 'delivered') return { title: 'Delivered', text: 'We hope it fits the way you pictured it.' };
    if (status === 'dispatched') return { title: 'It is on its way', text: 'The courier will call the number on the order.' };
    return { title: 'Thank you, it is paid for', text: 'We are getting it ready. This page follows it from here.' };
  }
  if (paymentStatus === 'review')
    return {
      title: 'We are checking your payment',
      text: 'It came in late, or for another amount than the order. A person will look at it, and either send the order or give the money back.',
    };
  if (paymentStatus === 'failed')
    return {
      title: 'The payment did not go through',
      text: 'Nothing was charged. Your pieces are still in your cart, and you can try again.',
    };
  if (paymentStatus === 'expired')
    return {
      title: 'This order ran out of time',
      text: 'The pieces went back on the rail. Try again and we will check they are still there.',
    };
  const until = heldUntil && new Date(heldUntil).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
  return {
    title: 'Waiting for your payment',
    text: until ? `We are holding your pieces until ${until}.` : 'Finish paying to place the order.',
  };
}
