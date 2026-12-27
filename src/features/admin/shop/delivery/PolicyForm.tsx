import { useState } from 'react';
import { Button, Chip, Switch, TextField } from '@/components/ui';
import type { AdminPolicy } from '@/domain/shop/contract';
import { NIGERIAN_STATES } from '@/domain/shop/states';
import { ApiFailure } from '@/lib/api';
import { nairaText, readNaira } from '../../parts/money';
import { Failed } from '../../parts/Notice';
import panel from '../../parts/Panel.module.css';
import { useAction } from '../../use-resource';
import { deliveryApi } from '../api';

export function PolicyForm({ policy, onDone }: { policy?: AdminPolicy; onDone: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [name, setName] = useState(policy?.name ?? '');
  const [fee, setFee] = useState(policy ? nairaText(policy.feeKobo) : '');
  const [days, setDays] = useState({ min: String(policy?.minDays ?? 1), max: String(policy?.maxDays ?? 3) });
  const [cutoff, setCutoff] = useState(String(policy?.cutoffHour ?? 14));
  const [active, setActive] = useState(policy?.active ?? true);
  const [states, setStates] = useState<ReadonlySet<string>>(new Set(policy?.states));

  const toggle = (state: string) => {
    const next = new Set(states);
    if (!next.delete(state)) next.add(state);
    setStates(next);
  };
  const save = () =>
    void run(async () => {
      const feeKobo = readNaira(fee);
      if (feeKobo === null)
        throw new ApiFailure(422, 'Check the fee.', {
          errors: [{ field: 'feeKobo', message: 'Write an amount in naira, like 2500.' }],
        });
      const body = {
        name,
        feeKobo,
        states: NIGERIAN_STATES.filter((s) => states.has(s)),
        minDays: Number(days.min),
        maxDays: Number(days.max),
        cutoffHour: Number(cutoff),
        active,
      };
      await (policy ? deliveryApi.update(policy.id, body) : deliveryApi.add(body));
      onDone();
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
      <div className={panel.columns}>
        <TextField
          label="Name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.currentTarget.value)}
          hint="Buyers see this, e.g. Express."
          error={fieldError('name')}
        />
        <TextField
          label="Fee in naira"
          inputMode="decimal"
          value={fee}
          onChange={(e) => setFee(e.currentTarget.value)}
          error={fieldError('feeKobo')}
        />
        <TextField
          label="Shortest time, in working days"
          inputMode="numeric"
          value={days.min}
          onChange={(e) => setDays({ ...days, min: e.currentTarget.value })}
          error={fieldError('minDays')}
        />
        <TextField
          label="Longest time, in working days"
          inputMode="numeric"
          value={days.max}
          onChange={(e) => setDays({ ...days, max: e.currentTarget.value })}
          error={fieldError('maxDays')}
        />
        <TextField
          label="Same-day cutoff, from 0 to 24"
          inputMode="numeric"
          value={cutoff}
          onChange={(e) => setCutoff(e.currentTarget.value)}
          hint="Lagos time. Later orders start the next working day."
          error={fieldError('cutoffHour')}
        />
      </div>
      <fieldset className={panel.stack}>
        <legend>
          <strong>Where it goes</strong> <span className={panel.quiet}>{states.size} chosen</span>
        </legend>
        <div className={panel.row}>
          <Button size="small" tone="secondary" onClick={() => setStates(new Set(NIGERIAN_STATES))}>
            All states
          </Button>
          <Button size="small" tone="ghost" onClick={() => setStates(new Set())}>
            None
          </Button>
        </div>
        <div className={panel.chips}>
          {NIGERIAN_STATES.map((s) => (
            <Chip key={s} selected={states.has(s)} onClick={() => toggle(s)}>
              {s}
            </Chip>
          ))}
        </div>
      </fieldset>
      <Switch checked={active} onChange={setActive}>
        Offer it at checkout
      </Switch>
      {error && (error.fields.length === 0 || fieldError('states')) && <Failed error={stateFailure(error)} />}
      <div className={panel.row}>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : policy ? 'Save' : 'Add it'}
        </Button>
      </div>
    </form>
  );
}

/** The states have no text box to put a message under, so theirs is shown on its own. */
const stateFailure = (error: ApiFailure): ApiFailure => {
  const about = error.fields.find((f) => f.field.startsWith('states'));
  return about ? new ApiFailure(error.status, about.message) : error;
};
