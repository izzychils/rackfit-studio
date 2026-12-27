import { useState, type FormEvent } from 'react';
import { Button, Switch, TextField } from '@/components/ui';
import { settings as api, type ShopSettings } from '../api';
import { readAmount } from '../parts/money';
import { Failed, Notice } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { useAction } from '../use-resource';

interface ShopRulesProps {
  settings: ShopSettings;
  /** They were changed a moment ago. */
  saved: boolean;
  onChange: () => void;
}

/** The few rules the shop itself follows. */
export function ShopRules({ settings, saved, onChange }: ShopRulesProps) {
  const [fee, setFee] = useState(settings.deliveryFee === null ? '' : String(settings.deliveryFee));
  const [approval, setApproval] = useState(settings.designsNeedApproval);
  const [limit, setLimit] = useState(String(settings.reportLimit));
  const [problems, setProblems] = useState<{ fee?: string; limit?: string }>({});
  const { busy, error, run, fieldError } = useAction();

  const save = (event: FormEvent) => {
    event.preventDefault();
    const amount = readAmount(fee);
    const most = /^\d{1,4}$/.test(limit.trim()) ? Number(limit) : 0;
    const wrong = {
      ...(amount === null && { fee: 'Write an amount in naira, like 2500. Use 0 for free delivery.' }),
      ...(most < 1 && { limit: 'Use a whole number, 1 or more.' }),
    };
    setProblems(wrong);
    if (amount === null || most < 1) return;
    const change = {
      ...(amount !== settings.deliveryFee && { delivery_fee: amount }),
      ...(approval !== settings.designsNeedApproval && { designs_need_approval: approval }),
      ...(most !== settings.reportLimit && { design_report_limit: most }),
    };
    if (Object.keys(change).length > 0) void run(() => api.change(change)).then((done) => done && onChange());
  };

  return (
    <Panel title="The shop">
      <form className={panel.stack} onSubmit={save} noValidate>
        {settings.deliveryFee === null && <Notice tone="alert">Nobody can check out until there is a delivery fee.</Notice>}
        <TextField
          label="Delivery fee, in naira"
          inputMode="decimal"
          autoComplete="off"
          value={fee}
          hint="One fee for every order, anywhere in Nigeria. Orders already placed keep theirs."
          error={problems.fee ?? fieldError('delivery_fee')}
          onChange={(e) => setFee(e.currentTarget.value)}
        />
        <Switch checked={approval} onChange={setApproval}>
          Look at new designs before they go in the lookbook
        </Switch>
        <TextField
          label="Reports before a design is hidden"
          inputMode="numeric"
          autoComplete="off"
          value={limit}
          hint="How many different people have to report it."
          error={problems.limit ?? fieldError('design_report_limit')}
          onChange={(e) => setLimit(e.currentTarget.value)}
        />
        {error && error.fields.length === 0 && <Failed error={error} />}
        {saved && !busy && <Notice tone="good">Saved. It counts from now on.</Notice>}
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
