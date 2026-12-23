import { useState, type KeyboardEvent } from 'react';
import type { Day } from '../api';
import { formatDay } from '../parts/format';
import styles from './DailyChart.module.css';

/** Bottom to top. "Failed" already includes the ones that timed out. */
const PARTS = [
  { key: 'ready', label: 'Worked' },
  { key: 'failed', label: 'Failed' },
  { key: 'pending', label: 'Still running' },
] as const;

/** A round number at or above the tallest day, that splits into whole halves. */
export function ceilingFor(most: number): number {
  if (most <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(most));
  const rounded = [1, 2, 4, 5, 10].map((m) => m * step).find((n) => n >= most)!;
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function DailyChart({ series }: { series: readonly Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const top = ceilingFor(Math.max(...series.map((d) => d.started), 0));
  const day = at === null ? undefined : series[at];
  const middle = Math.floor((series.length - 1) / 2);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    setAt((i) => Math.min(series.length - 1, Math.max(0, (i ?? series.length - 1 - step) + step)));
  };

  return (
    <figure className={styles.figure}>
      <figcaption className={styles.legend}>
        {PARTS.map((p) => (
          <span key={p.key}>
            <i data-part={p.key} />
            {p.label}
          </span>
        ))}
        <button type="button" aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? 'Show the chart' : 'Show as a table'}
        </button>
      </figcaption>

      {table ? (
        <div className={styles.table}>
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Started</th>
                {PARTS.map((p) => (
                  <th scope="col" key={p.key}>
                    {p.label}
                  </th>
                ))}
                <th scope="col">Credits</th>
              </tr>
            </thead>
            <tbody className="numeric">
              {series.toReversed().map((d) => (
                <tr key={d.date}>
                  <th scope="row">{formatDay(d.date)}</th>
                  <td>{d.started}</td>
                  {PARTS.map((p) => (
                    <td key={p.key}>{d[p.key]}</td>
                  ))}
                  <td>{d.credits_used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.chart}>
          <div className={`${styles.axis} numeric`} aria-hidden>
            {[top, top / 2, 0].map((n) => (
              <span key={n}>{n.toLocaleString('en')}</span>
            ))}
          </div>
          <div
            className={styles.plot}
            role="group"
            tabIndex={0}
            aria-label="Try-ons each day. Use the left and right arrow keys to read a day."
            onKeyDown={onKeyDown}
            onPointerLeave={() => setAt(null)}
            onBlur={() => setAt(null)}
          >
            {series.map((d, i) => (
              <div key={d.date} className={styles.day} data-active={i === at} onPointerEnter={() => setAt(i)}>
                <div style={{ height: `${(d.started / top) * 100}%` }}>
                  {PARTS.toReversed().map(
                    (p) => d[p.key] > 0 && <i key={p.key} data-part={p.key} style={{ flexGrow: d[p.key] }} />,
                  )}
                </div>
              </div>
            ))}
            {day && at !== null && (
              <div className={styles.tip} style={{ ['--at' as string]: (at + 0.5) / series.length }} aria-hidden>
                <p>{formatDay(day.date)}</p>
                {PARTS.map((p) => (
                  <p key={p.key}>
                    <i data-part={p.key} />
                    <strong className="numeric">{day[p.key]}</strong> {p.label.toLowerCase()}
                  </p>
                ))}
                {day.timed_out > 0 && <p>{day.timed_out} of the failures ran out of time</p>}
              </div>
            )}
          </div>
          <div className={styles.dates} aria-hidden>
            {[...new Set([0, middle, series.length - 1])].map(
              (i) => series[i] && <span key={i}>{formatDay(series[i].date)}</span>,
            )}
          </div>
          <p className="sr-only" role="status">
            {day && `${formatDay(day.date)}: ${PARTS.map((p) => `${day[p.key]} ${p.label.toLowerCase()}`).join(', ')}.`}
          </p>
        </div>
      )}
    </figure>
  );
}
