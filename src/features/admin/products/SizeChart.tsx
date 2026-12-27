import { Button, IconButton, Segments, Select } from '@/components/ui';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { blankSize, CHART_POINTS, pointLabel, type Fields, type SizeRow } from './product-fields';
import styles from './products.module.css';
import type { FormPart } from './use-product-form';

const SYSTEMS = [
  { value: 'alpha', label: 'Letters' },
  { value: 'EU', label: 'EU numbers' },
  { value: 'one-size', label: 'One size' },
] as const;
const SOURCES = [
  { value: 'measured', label: 'A tape measure on the real piece' },
  { value: 'sample-spec', label: 'The pattern it is cut from' },
  { value: 'estimated', label: 'An estimate' },
] as const;
const MOST = 20;

/** The numbers that fit advice comes from. Without them the shop says it cannot tell. */
export function SizeChart({ fields, set, errorFor }: FormPart) {
  const { sizes, points, system } = fields;
  const change = (key: number, next: Partial<SizeRow>) =>
    set({ sizes: sizes.map((s) => (s.key === key ? { ...s, ...next } : s)) });
  const free = CHART_POINTS.filter((p) => !points.includes(p));
  const setSystem = (next: Fields['system']) =>
    set({ system: next, ...(next === 'one-size' && { sizes: [sizes[0] ?? blankSize('One size')] }) });
  const problem = errorFor('sizes');
  return (
    <Panel
      title="Sizes"
      lead="In centimetres. Measure the finished piece the full way around for chest, waist and hip, not the width laid flat."
    >
      <Segments name="size-system" legend="How sizes are written" options={SYSTEMS} value={system} onChange={setSystem} />
      <div className={styles.scroll}>
        <table className={styles.chart}>
          <thead>
            <tr>
              <th scope="col">Size</th>
              {system === 'EU' && <th scope="col">Foot, in mm</th>}
              {points.map((p) => (
                <th scope="col" key={p}>
                  {pointLabel(p)}
                </th>
              ))}
              <th scope="col">Sold</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((s, i) => {
              const name = s.label || `size ${i + 1}`;
              return (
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
                  {system === 'EU' && (
                    <td>
                      <input
                        className={styles.small}
                        inputMode="numeric"
                        aria-label={`Foot length of ${name}`}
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
                        aria-label={`${pointLabel(p)} of ${name}`}
                        value={s.garment[p] ?? ''}
                        aria-invalid={errorFor(`sizes.${i}.garment.${p}`) !== undefined}
                        onChange={(e) => change(s.key, { garment: { ...s.garment, [p]: e.currentTarget.value } })}
                      />
                    </td>
                  ))}
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${name} is sold`}
                      checked={s.available}
                      onChange={(e) => change(s.key, { available: e.currentTarget.checked })}
                    />
                  </td>
                  <td>
                    <IconButton
                      icon="trash"
                      label={`Remove ${name}`}
                      disabled={sizes.length === 1}
                      onClick={() => set({ sizes: sizes.filter((other) => other.key !== s.key) })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {problem && (
        <p className={styles.error} role="alert">
          {problem}
        </p>
      )}
      <div className={panel.row}>
        <Button
          size="small"
          tone="secondary"
          icon="plus"
          disabled={sizes.length >= MOST || system === 'one-size'}
          onClick={() => set({ sizes: [...sizes, blankSize()] })}
        >
          Add a size
        </Button>
        {free.length > 0 && (
          <Select
            label="Add a measurement"
            value=""
            options={[{ value: '', label: 'Choose' }, ...free.map((p) => ({ value: p, label: pointLabel(p) }))]}
            onChange={(p) => set({ points: CHART_POINTS.filter((c) => c === p || points.includes(c)) })}
          />
        )}
      </div>
      <div className={panel.row}>
        <Select
          label="Usual size"
          value={String(fields.usual)}
          options={sizes.map((s, i) => ({ value: String(s.key), label: s.label || `Size ${i + 1}` }))}
          onChange={(key) => set({ usual: Number(key) })}
        />
        <Select
          label="Where the numbers come from"
          value={fields.provenance}
          options={SOURCES}
          onChange={(provenance) => set({ provenance })}
        />
      </div>
      <p className={panel.quiet}>
        Leave a box empty when it was not measured. The shop then says that it cannot tell, instead of guessing.
      </p>
    </Panel>
  );
}
