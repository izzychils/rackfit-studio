import { Badge } from '@/components/ui';
import type { AdminProduct, OrderSummary } from '@/domain/shop/contract';
import { ORDER_LABEL, PAYMENT_LABEL } from '@/domain/shop/order-status';

const PRODUCT = { draft: ['Draft', 'plain'], published: ['In the shop', 'good'], archived: ['Archived', 'plain'] } as const;

export function ProductBadge({ status }: { status: AdminProduct['status'] }) {
  const [label, tone] = PRODUCT[status];
  return <Badge tone={tone}>{label}</Badge>;
}

/** One badge for the two states an order has: whether it is paid, and then where it is. */
export function OrderBadge({ order }: { order: Pick<OrderSummary, 'paymentStatus' | 'status'> }) {
  const { paymentStatus, status } = order;
  if (status === 'cancelled') return <Badge>{ORDER_LABEL.cancelled}</Badge>;
  if (paymentStatus !== 'paid')
    return (
      <Badge tone={paymentStatus === 'review' || paymentStatus === 'failed' ? 'alert' : 'plain'}>
        {PAYMENT_LABEL[paymentStatus]}
      </Badge>
    );
  return <Badge tone={status === 'delivered' ? 'good' : 'accent'}>{ORDER_LABEL[status]}</Badge>;
}
