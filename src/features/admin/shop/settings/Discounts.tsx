import { useState } from 'react';
import { Badge, Button, Segments, Skeleton, TextField } from '@/components/ui';
import type { AdminDiscount } from '@/domain/shop/contract';
import { formatKobo } from '@/domain/shop/money';
import { ApiFailure } from '@/lib/api';
import { readNaira } from '../../parts/money';
import { Failed } from '../../parts/Notice';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import styles from '../../parts/Table.module.css';
import { useAction, useResource } from '../../use-resource';
import { settingsApi } from '../api';

const KINDS = [
  { value: 'percent', label: 'Percent off' },
  { value: 'amount', label: 'Naira off' },
] as const;

export function Discounts() {
  const { data, error, reload } = useResource('discounts', settingsApi.discounts);
  return (
    <Panel
      title="Discount codes"
      lead="Taken off the pieces, never off delivery. A code can be turned off, and stays on the orders that used it."
    >
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={120} />}
      {data && data.length > 0 && (
        <div className={styles.wrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Takes off</th>
                <th scope="col">From</th>
                <th scope="col">Used</th>
                <th scope="col">
                  <span className="sr-only">Turn on or off</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <Row key={d.code} discount={d} onChange={reload} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <NewCode onAdded={reload} />
    </Panel>
  );
}

function Row({ discount: d, onChange }: { discount: AdminDiscount; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const { used: _, ...body } = d;
  const toggle = () => void run(() => settingsApi.saveDiscount({ ...body, active: !d.active })).then((ok) => ok && onChange());
  return (
    <tr>
      <th scope="row">
        <span>
          {d.code} {!d.active && <Badge>Off</Badge>}
          {error && <Failed error={error} />}
        </span>
      </th>
      <td data-label="Takes off">{d.percent > 0 ? `${d.percent}%` : formatKobo(d.amountKobo)}</td>
      <td data-label="From">{d.minimumKobo > 0 ? formatKobo(d.minimumKobo) : 'Any amount'}</td>
      <td data-label="Used">{d.maxUses === null ? d.used : `${d.used} of ${d.maxUses}`}</td>
      <td data-end>
        <Button size="small" tone="secondary" disabled={busy} onClick={toggle}>
          Turn {d.active ? 'off' : 'on'}
          <span className="sr-only"> {d.code}</span>
        </Button>
      </td>
    </tr>
  );
}

const BLANK = { code: '', value: '', minimum: '', uses: '' };

function NewCode({ onAdded }: { onAdded: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('percent');
  const [form, setForm] = useState(BLANK);
  const save = () =>
    void run(async () => {
      const wrong = (field: string, message: string) =>
        new ApiFailure(422, 'Check the marked box.', { errors: [{ field, message }] });
      const amount = kind === 'amount' ? readNaira(form.value) : 0;
      const minimumKobo = form.minimum.trim() ? readNaira(form.minimum) : 0;
      if (amount === null) throw wrong('percent', 'Write an amount in naira, like 2000.');
      if (minimumKobo === null) throw wrong('minimumKobo', 'Write an amount in naira, or leave it empty.');
      await settingsApi.saveDiscount({
        code: form.code,
        percent: kind === 'percent' ? Number(form.value) : 0,
        amountKobo: amount,
        minimumKobo,
        maxUses: form.uses.trim() ? Number(form.uses) : null,
        active: true,
      });
      setForm(BLANK);
      onAdded();
    });
  return (
    <form
      className={panel.stack}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h3>New code</h3>
      <Segments name="discount-kind" legend="What it takes off" options={KINDS} value={kind} onChange={setKind} />
      <div className={panel.columns}>
        <TextField
          label="Code"
          value={form.code}
          autoComplete="off"
          onChange={(e) => setForm({ ...form, code: e.currentTarget.value.toUpperCase() })}
          error={fieldError('code')}
        />
        <TextField
          label={kind === 'percent' ? 'Percent' : 'Naira'}
          inputMode="decimal"
          value={form.value}
          onChange={(e) => setForm({ ...form, value: e.currentTarget.value })}
          error={fieldError('percent') ?? fieldError('amountKobo')}
        />
        <TextField
          label="Smallest order, in naira"
          inputMode="decimal"
          value={form.minimum}
          onChange={(e) => setForm({ ...form, minimum: e.currentTarget.value })}
          hint="Empty means any amount."
          error={fieldError('minimumKobo')}
        />
        <TextField
          label="How many times"
          inputMode="numeric"
          value={form.uses}
          onChange={(e) => setForm({ ...form, uses: e.currentTarget.value })}
          hint="Empty means no limit."
          error={fieldError('maxUses')}
        />
      </div>
      {error && error.fields.length === 0 && <Failed error={error} />}
      <div className={panel.row}>
        <Button type="submit" tone="secondary" icon="plus" disabled={busy}>
          {busy ? 'Saving…' : 'Save the code'}
        </Button>
      </div>
    </form>
  );
}
