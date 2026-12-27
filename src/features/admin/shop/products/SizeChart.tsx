import { Button, IconButton, Segments, Select } from '@/components/ui';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { blankSize, CHART_POINTS, pointLabel, type Fields, type SizeRow } from './product-fields';
import styles from './ProductForm.module.css';
import type { FormPart } from './ProductForm';

const SYSTEMS = [
  { value: 'alpha', label: 'Letters' },
  { value: 'EU', label: 'EU numbers' },
  { value: 'one-size', label: 'One size' },
] as const;
const TAKEN = [
  { value: 'garment', label: 'The finished garment' },
  { value: 'body', label: 'The body it is made for' },
] as const;
const MOST = 20;

/** The numbers the fit words come from. Without them the shop says it cannot tell. */
export function SizeChart({ fields, set, errorFor }: FormPart) {
  const { sizes, points, sizeSystem } = fields;
  const change = (key: number, next: Partial<SizeRow>) =>
    set({ sizes: sizes.map((s) => (s.key === key ? { ...s, ...next } : s)) });
  const free = CHART_POINTS.filter((p) => !points.includes(p));
  const setSystem = (next: Fields['sizeSystem']) =>
    set({ sizeSystem: next, ...(next === 'one-size' && { sizes: [sizes[0] ?? blankSize('One size')] }) });
  const chartError = errorFor('sizes');
  return (
    <Panel
      title="Sizes and measurements"
      lead="In centimetres. Measure the full way around for chest, waist and hip, not the width laid flat. A size name is only a label: the fit is worked out from the numbers."
    >
      <div className={panel.row}>
        <Segments name="size-system" legend="How sizes are written" options={SYSTEMS} value={sizeSystem} onChange={setSystem} />
        <Select
          label="Measured on"
          value={fields.measurementType}
          options={TAKEN}
          onChange={(measurementType) => set({ measurementType })}
        />
      </div>
      <div className={styles.scroll}>
        <table className={styles.chart}>
          <thead>
            <tr>
              <th scope="col">Size</th>
              {sizeSystem === 'EU' && <th scope="col">Foot, in mm</th>}
              {points.map((p) => (
                <th scope="col" key={p}>
                  {pointLabel(p)}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((s, i) => (
              <tr key={s.key}>
                <td>
                  <input
                    className={styles.small}
                    aria-label={`Name of size ${i + 1}`}
                    value={s.label}
                    maxLength={20}
                    aria-invalid={errorFor(`sizes.${i}.label`) !== undefined}
                    onChange={(e) => change(s.key, { label: e.currentTarget.value })}
                  />
                </td>
                {sizeSystem === 'EU' && (
                  <td>
                    <input
                      className={styles.small}
                      inputMode="numeric"
                      aria-label={`Foot length of ${s.label || `size ${i + 1}`}`}
                      value={s.foot}
                      aria-invalid={errorFor(`sizes.${i}.footLengthMm`) !== undefined}
                      onChange={(e) => change(s.key, { foot: e.currentTarget.value })}
                    />
                  </td>
                )}
                {points.map((p) => (
                  <td key={p}>
                    <input
                      className={styles.small}
                      inputMode="decimal"
                      aria-label={`${pointLabel(p)} of ${s.label || `size ${i + 1}`}`}
                      value={s.measurements[p] ?? ''}
                      aria-invalid={errorFor(`sizes.${i}.measurements.${p}`) !== undefined}
                      onChange={(e) => change(s.key, { measurements: { ...s.measurements, [p]: e.currentTarget.value } })}
                    />
                  </td>
                ))}
                <td>
                  <IconButton
                    icon="trash"
                    label={`Remove ${s.label || `size ${i + 1}`}`}
                    disabled={sizes.length === 1}
                    onClick={() => set({ sizes: sizes.filter((other) => other.key !== s.key) })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {chartError && (
        <p className={styles.error} role="alert">
          {chartError}
        </p>
      )}
      <div className={panel.row}>
        <Button
          size="small"
          tone="secondary"
          icon="plus"
          disabled={sizes.length >= MOST || sizeSystem === 'one-size'}
          onClick={() => set({ sizes: [...sizes, blankSize()] })}
        >
          Add a size
        </Button>
        {free.length > 0 && (
          <Select
            label="Add a measurement"
            value=""
            options={[{ value: '', label: 'Choose' }, ...free.map((p) => ({ value: p, label: pointLabel(p) }))]}
            onChange={(p) => p !== '' && set({ points: [...points, p as (typeof CHART_POINTS)[number]] })}
          />
        )}
      </div>
      <p className={panel.quiet}>
        Leave a box empty when it was not measured. The shop then says “We need the size chart to estimate fit” instead of
        guessing.
      </p>
    </Panel>
  );
}
