import { useState } from 'react';
import { Button, TextField } from '@/components/ui';
import { formatPrice } from '@/domain/catalog/price';
import { orders, type AdminOrder } from '../api';
import { readAmount } from '../parts/money';
import { Failed, Notice } from '../parts/Notice';
import panel from '../parts/Panel.module.css';
import { useAction } from '../use-resource';

/** The API wants at least this much. */
const SHORTEST_NOTE = 3;

/** Writes down money that was given back at Paystack. Nothing here can move money. */
export function Refund({ order, onChange }: { order: AdminOrder; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(order.total));
  const [note, setNote] = useState('');
  const [problems, setProblems] = useState<{ amount?: string; note?: string }>({});
  const { busy, error, run, fieldError } = useAction();
  if (order.refund !== null)
    return <Notice>{formatPrice({ amount: order.refund, currency: order.currency })} was given back.</Notice>;
  if (!open)
    return (
      <div>
        <Button tone="secondary" size="small" onClick={() => setOpen(true)}>
          Write down a refund
        </Button>
      </div>
    );
  const save = () => {
    const read = readAmount(amount);
    const why = note.trim();
    setProblems({
      ...(!read && { amount: 'Write an amount, like 45000.' }),
      ...(why.length < SHORTEST_NOTE && { note: 'Write a few words about why.' }),
    });
    if (!read || why.length < SHORTEST_NOTE) return;
    void run(() => orders.refund(order.id, { amount: read, note: why })).then((done) => done && onChange());
  };
  return (
    <div className={panel.stack}>
      <p className={panel.quiet}>Give the money back in the Paystack dashboard first. This only writes it down.</p>
      <TextField
        label="How much was given back"
        inputMode="decimal"
        value={amount}
        error={problems.amount ?? fieldError('amount')}
        onChange={(e) => setAmount(e.currentTarget.value)}
      />
      <TextField
        label="Why, and how it was given back"
        maxLength={500}
        value={note}
        error={problems.note ?? fieldError('note')}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
      {error && <Failed error={error} />}
      <div className={panel.row}>
        <Button size="small" disabled={busy} onClick={save}>
          {busy ? 'Saving…' : 'Write it down'}
        </Button>
        <Button tone="ghost" size="small" onClick={() => setOpen(false)}>
          Never mind
        </Button>
      </div>
    </div>
  );
}
