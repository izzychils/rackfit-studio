import { useState } from 'react';
import { Button, Dialog, Select, TextField } from '@/components/ui';
import { STOCK_REASONS, type VariantRow } from '@/domain/shop/contract';
import { formatMoment } from '../../parts/format';
import { Failed } from '../../parts/Notice';
import panel from '../../parts/Panel.module.css';
import { useAction, useResource } from '../../use-resource';
import { variantsApi } from '../api';
import styles from './ProductForm.module.css';

type Reason = (typeof STOCK_REASONS)[number];
const REASONS = STOCK_REASONS.map((value) => ({ value, label: value }));

interface StockDialogProps {
  variant: VariantRow;
  onClose: () => void;
  onDone: () => void;
}

/** Adds or takes away, and never just overwrites: two people counting at once would undo each other. */
export function StockDialog({ variant, onClose, onDone }: StockDialogProps) {
  const { busy, error, run, fieldError } = useAction();
  const history = useResource(variant.id, () => variantsApi.history(variant.id));
  const [change, setChange] = useState('');
  const [reason, setReason] = useState<Reason>('Delivery received');
  const [note, setNote] = useState('');
  const by = Number(change);
  const after = variant.stock + (Number.isInteger(by) ? by : 0);
  const save = () =>
    void run(() => variantsApi.adjust(variant.id, { change: change.trim() ? by : 0, reason, note })).then((ok) => ok && onDone());
  return (
    <Dialog
      title={`${variant.product}, ${variant.color}, ${variant.size}`}
      onClose={onClose}
      actions={
        <>
          <Button disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save the count'}
          </Button>
          <Button tone="secondary" onClick={onClose}>
            Leave it
          </Button>
        </>
      }
    >
      <div className={panel.stack}>
        <TextField
          label="How many to add, or take away with a minus"
          inputMode="text"
          placeholder="12 or -2"
          value={change}
          onChange={(e) => setChange(e.currentTarget.value)}
          hint={`There are ${variant.stock} now, so that makes ${after}.`}
          error={fieldError('change') && 'Enter a whole number, like 12 or -2.'}
        />
        <Select label="Why" value={reason} options={REASONS} onChange={setReason} />
        <TextField label="Note" value={note} maxLength={200} onChange={(e) => setNote(e.currentTarget.value)} hint="Optional." />
        {error && error.fields.length === 0 && <Failed error={error} />}
        {history.data && history.data.length > 0 && (
          <ul className={styles.history} aria-label="Earlier changes">
            {history.data.map((m) => (
              <li key={m.id}>
                <b className="numeric" data-down={m.change < 0}>
                  {m.change > 0 ? `+${m.change}` : m.change}
                </b>
                {m.reason}, leaving {m.stockAfter}
                <span>
                  {formatMoment(m.at)}, {m.actor}
                  {m.note && `: ${m.note}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
