import { Badge } from '@/components/ui';
import { STATUS_LABEL, type Order, type OrderStatus } from '@/domain/shop/order';

const TONE: Record<OrderStatus, 'plain' | 'accent' | 'good'> = {
  processing: 'plain',
  paid: 'accent',
  shipped: 'accent',
  delivered: 'good',
  cancelled: 'plain',
};
/** The dashboard says what to do, where the shopper is told what happened. */
export const TO_DO: Record<OrderStatus, string> = { ...STATUS_LABEL, paid: 'To pack' };

export function OrderBadge({ order: { status, refund } }: { order: Pick<Order, 'status' | 'refund'> }) {
  return (
    <>
      <Badge tone={TONE[status]}>{TO_DO[status]}</Badge>
      {refund !== null && <Badge>Refunded</Badge>}
    </>
  );
}
