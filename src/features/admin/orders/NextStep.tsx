import { useState } from 'react';
import { Button, Switch } from '@/components/ui';
import { orders, type AdminOrder } from '../api';
import { Confirm } from '../parts/Confirm';
import { Failed, Notice } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { useAction } from '../use-resource';

const STEP: Record<string, string> = {
  shipped: 'It is on its way',
  delivered: 'It was delivered',
  cancelled: 'Cancel the order',
};
const NOW: Record<AdminOrder['status'], string> = {
  processing:
    'Not paid yet. Only Paystack can mark an order as paid, and after an hour without payment it is cancelled by itself.',
  paid: 'Paid. Pack it, hand it to the courier, then say so here.',
  shipped: 'With the courier. The customer gets an email once you mark it as delivered.',
  delivered: 'Delivered. There is nothing left to do.',
  cancelled: 'Cancelled. There is nothing left to do.',
};

/** What can be done with this order now. The API says which steps there are. */
export function NextStep({ order, onChange }: { order: AdminOrder; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  // A parcel that already left is not back on the shelf.
  const [restock, setRestock] = useState(order.status !== 'shipped');
  const change = (body: Parameters<typeof orders.change>[1]) =>
    void run(() => orders.change(order.id, body)).then((done) => {
      setAsking(false);
      if (done) onChange();
    });

  if (order.next.length === 0) return <Notice tone={order.status === 'delivered' ? 'good' : 'plain'}>{NOW[order.status]}</Notice>;
  return (
    <Panel title="Next step" lead={NOW[order.status]}>
      {error && <Failed error={error} />}
      <div className={panel.row}>
        {order.next.map((status) =>
          status === 'cancelled' ? (
            <Button key={status} tone="ghost" disabled={busy} onClick={() => setAsking(true)}>
              {STEP[status]}
            </Button>
          ) : (
            <Button key={status} disabled={busy} onClick={() => change({ status })}>
              {STEP[status] ?? status}
            </Button>
          ),
        )}
      </div>
      {asking && (
        <Confirm
          title={`Cancel ${order.number}?`}
          action="Cancel the order"
          busy={busy}
          onClose={() => setAsking(false)}
          onConfirm={() => change({ status: 'cancelled', restock })}
        >
          <p>
            This cannot be undone.
            {order.paidAt && ' The money does not go back by itself: refund it in Paystack, then write the refund down here.'}
          </p>
          <Switch checked={restock} onChange={setRestock}>
            Put the pieces back on sale
          </Switch>
        </Confirm>
      )}
    </Panel>
  );
}
