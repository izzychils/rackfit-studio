import { useState } from 'react';
import { Button, TextField } from '@/components/ui';
import type { Order } from '@/domain/shop/contract';
import { nextSteps, PAYMENT_LABEL, type OrderStatus } from '@/domain/shop/order-status';
import { Failed, Notice } from '../../parts/Notice';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { useAction } from '../../use-resource';
import { ordersApi } from '../api';
import { useMay } from '../session';

const STEP: Record<OrderStatus, string> = {
  waiting: 'Wait',
  new: 'Reopen',
  processing: 'Start preparing it',
  dispatched: 'Hand it to the courier',
  delivered: 'Mark as delivered',
  cancelled: 'Cancel the order',
};

interface NextStepProps {
  order: Order;
  onChange: (order: Order) => void;
  /** Somebody else changed it first. */
  onStale: () => void;
}

/** What can be done with this order now. Every change is written down with who and why. */
export function NextStep({ order, onChange, onStale }: NextStepProps) {
  const { busy, error, run, fieldError } = useAction();
  const [open, setOpen] = useState<'dates' | 'cancel' | null>(null);
  const [reason, setReason] = useState('');
  const [dates, setDates] = useState({ from: order.etaFrom, to: order.etaTo });
  const steps = nextSteps(order.paymentStatus, order.status);
  const change = (work: () => Promise<Order>) => void run(async () => onChange(await work()));
  const { id, version } = order;

  if (order.paymentStatus === 'review') return <HeldPayment order={order} onChange={onChange} />;
  if (steps.length === 0)
    return (
      <Notice tone={order.status === 'delivered' ? 'good' : 'plain'}>
        {order.status === 'delivered'
          ? 'Delivered. There is nothing left to do.'
          : order.status === 'cancelled'
            ? 'Cancelled. There is nothing left to do.'
            : `${PAYMENT_LABEL[order.paymentStatus]}. It cannot move before the payment is confirmed.`}
      </Notice>
    );
  const forward = steps.find((s) => s !== 'cancelled');
  return (
    <Panel title="Next step">
      {error && error.fields.length === 0 && (
        <Failed error={error} {...(error.code === 'CHANGED_MEANWHILE' && { onRetry: onStale })} />
      )}
      <div className={panel.row}>
        {forward && (
          <Button disabled={busy} onClick={() => change(() => ordersApi.move(id, { status: forward, reason: '', version }))}>
            {STEP[forward]}
          </Button>
        )}
        <Button tone="secondary" disabled={busy} onClick={() => setOpen(open === 'dates' ? null : 'dates')}>
          Change the dates
        </Button>
        {steps.includes('cancelled') && (
          <Button tone="ghost" disabled={busy} onClick={() => setOpen(open === 'cancel' ? null : 'cancel')}>
            Cancel the order
          </Button>
        )}
      </div>
      {open && (
        <div className={panel.stack}>
          {open === 'dates' && (
            <div className={panel.columns}>
              <TextField
                label="First day"
                type="date"
                value={dates.from}
                onChange={(e) => setDates({ ...dates, from: e.currentTarget.value })}
                error={fieldError('from')}
              />
              <TextField
                label="Last day"
                type="date"
                value={dates.to}
                onChange={(e) => setDates({ ...dates, to: e.currentTarget.value })}
                error={fieldError('to')}
              />
            </div>
          )}
          <TextField
            label="Why"
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.currentTarget.value)}
            hint="The buyer sees this on their order page."
            error={fieldError('reason')}
          />
          <div className={panel.row}>
            {open === 'dates' ? (
              <Button disabled={busy} onClick={() => change(() => ordersApi.setDates(id, { ...dates, reason, version }))}>
                Save the dates
              </Button>
            ) : (
              <Button disabled={busy} onClick={() => change(() => ordersApi.move(id, { status: 'cancelled', reason, version }))}>
                Cancel it and put the pieces back
              </Button>
            )}
          </div>
          {open === 'cancel' && (
            <p className={panel.quiet}>
              {order.practice
                ? 'This was a practice payment, so there is nothing to give back.'
                : 'This does not send the money back. Do that in your Paystack dashboard.'}
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

/** Money that came in too late, or not for the right amount. A person has to decide. */
function HeldPayment({ order, onChange }: { order: Order; onChange: (order: Order) => void }) {
  const { busy, error, run, fieldError } = useAction();
  const may = useMay('orders.settle');
  const [reason, setReason] = useState('');
  const settle = (decision: 'accept' | 'cancel') =>
    void run(async () => onChange(await ordersApi.settle(order.id, { decision, reason, version: order.version })));
  return (
    <Panel
      title="Decide about this payment"
      lead="The money came in after the time to pay had run out, or for another amount than the order. “What happened” below says which. Accept it if the pieces are still there and the amount is right, or cancel and give the money back."
    >
      {error && error.fields.length === 0 && <Failed error={error} />}
      {may ? (
        <>
          <TextField
            label="Why"
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.currentTarget.value)}
            error={fieldError('reason')}
          />
          <div className={panel.row}>
            <Button disabled={busy} onClick={() => settle('accept')}>
              Accept and prepare it
            </Button>
            <Button tone="secondary" disabled={busy} onClick={() => settle('cancel')}>
              Cancel it
            </Button>
          </div>
          <p className={panel.quiet}>Cancelling does not send the money back. Do that in your Paystack dashboard.</p>
        </>
      ) : (
        <Notice>An owner or a store admin has to decide this.</Notice>
      )}
    </Panel>
  );
}
