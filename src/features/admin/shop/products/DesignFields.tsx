import { Switch, TextField } from '@/components/ui';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import type { FormPart } from './ProductForm';

export function DesignFields({ fields, set, errorFor }: FormPart) {
  const { design } = fields;
  const change = (next: Partial<typeof design>) => set({ design: { ...design, ...next } });
  return (
    <Panel title="Printing" lead="Whether buyers can put their own design on it, how large it can be, and what it costs.">
      <div className={panel.row}>
        <Switch checked={design.front} onChange={(front) => change({ front })}>
          Print on the front
        </Switch>
        <Switch checked={design.back} onChange={(back) => change({ back })}>
          Print on the back
        </Switch>
      </div>
      {(design.front || design.back) && (
        <div className={panel.columns}>
          <TextField
            label="Width of the print, in cm"
            inputMode="decimal"
            value={design.width}
            onChange={(e) => change({ width: e.currentTarget.value })}
            error={errorFor('design.widthCm')}
          />
          <TextField
            label="Height of the print, in cm"
            inputMode="decimal"
            value={design.height}
            onChange={(e) => change({ height: e.currentTarget.value })}
            error={errorFor('design.heightCm')}
          />
          <TextField
            label="Fee in naira"
            inputMode="decimal"
            value={design.fee}
            onChange={(e) => change({ fee: e.currentTarget.value })}
            hint="For each piece."
            error={errorFor('design.feeKobo')}
          />
          <TextField
            label="Working days it takes"
            inputMode="numeric"
            value={design.days}
            onChange={(e) => change({ days: e.currentTarget.value })}
            hint="Added to every delivery date."
            error={errorFor('design.days')}
          />
        </div>
      )}
    </Panel>
  );
}
