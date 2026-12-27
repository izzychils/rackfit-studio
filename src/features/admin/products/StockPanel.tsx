import { useState, type FormEvent } from 'react';
import { Button, Segments, Skeleton } from '@/components/ui';
import { stock as api, type AdminProduct, type StockCell, type StockGrid } from '../api';
import { Failed, Notice } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { useAction, useResource } from '../use-resource';
import styles from './products.module.css';

const WAYS = [
  { value: 'add', label: 'Add or take away' },
  { value: 'count', label: 'Set what I counted' },
] as const;
type Way = (typeof WAYS)[number]['value'];
const HOW: Record<Way, string> = {
  add: 'For a delivery, or a piece that got damaged: write how many to add, or -1 to take one away. It is safe while people are buying.',
  count: 'After counting the shelf: write the exact number. It replaces the one that is there.',
};

/** How many there are of every colour in every size. */
export function StockPanel({ product }: { product: AdminProduct }) {
  const { data, error, reload } = useResource(`stock-${product.id}`, () => api.of(product.id));
  return (
    <div id="stock">
      <Panel title="Stock">
        {error && <Failed error={error} onRetry={reload} />}
        {!data && !error && <Skeleton height={180} />}
        {data && <Grid product={product} left={data} onChange={reload} />}
      </Panel>
    </div>
  );
}

const cellKey = (c: StockCell) => `${c.colour_id}/${c.size_id}`;

function Grid({ product, left, onChange }: { product: AdminProduct; left: StockGrid; onChange: () => void }) {
  const [way, setWay] = useState<Way>('add');
  const [typed, setTyped] = useState<Readonly<Record<string, string>>>({});
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const cells = product.colorways.flatMap((c) =>
    product.sizes.map((s) => ({ colour_id: c.id, size_id: s.id, has: left[c.id]?.[s.id] ?? 0 })),
  );
  const good = way === 'add' ? /^[+-]?\d{1,5}$/ : /^\d{1,6}$/;
  const wrong = (key: string) => Boolean(typed[key]?.trim()) && !good.test(typed[key]!.trim());
  const filled = cells.filter((c) => typed[cellKey(c)]?.trim());
  const ready = filled.length > 0 && !filled.some((c) => wrong(cellKey(c)));

  const type = (key: string, text: string) => {
    setSaved(false);
    setTyped((t) => ({ ...t, [key]: text }));
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    void run(async () => {
      if (way === 'count') {
        await api.set(
          product.id,
          filled.map(({ has: _has, ...c }) => ({ ...c, quantity: Number(typed[cellKey(c)]) })),
        );
        return setTyped({});
      }
      for (const { has: _has, ...c } of filled) {
        await api.adjust(product.id, { ...c, change: Number(typed[cellKey(c)]) });
        // Emptied one by one, so pressing again after a failure never adds the same delivery twice.
        setTyped(({ [cellKey(c)]: _done, ...rest }) => rest);
      }
    }).then((done) => {
      setSaved(done);
      onChange();
    });
  };

  return (
    <form className={panel.stack} onSubmit={save}>
      <Segments
        name="stock-way"
        legend="What to write in the boxes"
        options={WAYS}
        value={way}
        onChange={(next) => {
          setWay(next);
          setTyped({});
        }}
      />
      <p className={panel.quiet}>{HOW[way]}</p>
      <div className={styles.scroll}>
        <table className={styles.chart}>
          <thead>
            <tr>
              <th scope="col">Colour</th>
              {product.sizes.map((s) => (
                <th scope="col" key={s.id}>
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {product.colorways.map((colour) => (
              <tr key={colour.id}>
                <th scope="row">{colour.label}</th>
                {product.sizes.map((size) => {
                  const cell = { colour_id: colour.id, size_id: size.id };
                  const key = cellKey(cell);
                  const has = left[colour.id]?.[size.id] ?? 0;
                  return (
                    <td key={size.id}>
                      <label className={styles.count}>
                        <span className="numeric" data-none={has === 0}>
                          {has}
                        </span>
                        <input
                          className={styles.small}
                          inputMode={way === 'add' ? 'text' : 'numeric'}
                          placeholder={way === 'add' ? '+0' : String(has)}
                          aria-label={`${colour.label}, ${size.label}: ${has} now. ${way === 'add' ? 'Add' : 'Counted'}`}
                          aria-invalid={wrong(key)}
                          autoComplete="off"
                          value={typed[key] ?? ''}
                          onChange={(e) => type(key, e.currentTarget.value)}
                        />
                      </label>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <Failed error={error} />}
      {saved && <Notice tone="good">Saved.</Notice>}
      <div>
        <Button type="submit" disabled={busy || !ready}>
          {busy ? 'Saving…' : 'Save the stock'}
        </Button>
      </div>
    </form>
  );
}
