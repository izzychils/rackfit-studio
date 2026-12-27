import { useState } from 'react';
import { Button, IconButton, TextField } from '@/components/ui';
import { formatDay } from '../../parts/format';
import { Failed } from '../../parts/Notice';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { useAction } from '../../use-resource';
import { deliveryApi } from '../api';
import styles from './Delivery.module.css';

/** Holidays and stocktakes. Delivery dates jump over them. */
export function ClosedDays({ days, onChange }: { days: readonly { day: string; note: string }[]; onChange: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [day, setDay] = useState('');
  const [note, setNote] = useState('');
  const change = (work: () => Promise<unknown>) => void run(work).then((done) => done && onChange());
  return (
    <Panel title="Days off" lead="Nothing is packed or delivered on these days, or at weekends. Delivery dates skip them.">
      {days.length > 0 && (
        <ul className={styles.closed}>
          {days.map((d) => (
            <li key={d.day}>
              <strong>{formatDay(d.day)}</strong> {d.note}
              <IconButton
                icon="close"
                label={`Work on ${formatDay(d.day)} after all`}
                disabled={busy}
                onClick={() => change(() => deliveryApi.open(d.day))}
              />
            </li>
          ))}
        </ul>
      )}
      <form
        className={panel.columns}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          change(async () => {
            await deliveryApi.close(day, note);
            setDay('');
            setNote('');
          });
        }}
      >
        <TextField
          label="Day"
          type="date"
          value={day}
          onChange={(e) => setDay(e.currentTarget.value)}
          error={fieldError('day') && 'Choose a day.'}
        />
        <TextField
          label="What it is for"
          value={note}
          maxLength={80}
          onChange={(e) => setNote(e.currentTarget.value)}
          hint="Only staff see this."
        />
        <div className={styles.beside}>
          <Button type="submit" tone="secondary" icon="plus" disabled={busy}>
            Add the day
          </Button>
        </div>
      </form>
      {error && error.fields.length === 0 && <Failed error={error} />}
    </Panel>
  );
}
