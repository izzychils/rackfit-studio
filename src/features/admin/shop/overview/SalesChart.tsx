import { useState, type KeyboardEvent } from 'react';
import type { Overview } from '@/domain/shop/contract';
import { formatKobo, toKobo, toNaira } from '@/domain/shop/money';
import styles from '../../parts/chart.module.css';
import { formatDay } from '../../parts/format';
import { ceilingFor } from '../../parts/scale';

const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const countOf = (orders: number) => `${orders} ${orders === 1 ? 'order' : 'orders'}`;

/** Money taken each day. One colour, because there is one thing to read. */
export function SalesChart({ days }: { days: Overview['days'] }) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  // Below this the axis would show fractions of a sale.
  const top = toKobo(ceilingFor(Math.max(10_000, ...days.map((d) => toNaira(d.kobo)))));
  const day = at === null ? undefined : days[at];
  const middle = Math.floor((days.length - 1) / 2);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    setAt((i) => Math.min(days.length - 1, Math.max(0, (i ?? days.length - 1 - step) + step)));
  };

  return (
    <figure className={styles.figure}>
      <figcaption className={styles.legend}>
        <span className={styles.note}>The last {days.length} days, by the day the payment was confirmed</span>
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
                <th scope="col">Orders</th>
                <th scope="col">Sales</th>
              </tr>
            </thead>
            <tbody className="numeric">
              {days.toReversed().map((d) => (
                <tr key={d.day}>
                  <th scope="row">{formatDay(d.day)}</th>
                  <td>{d.orders}</td>
                  <td>{formatKobo(d.kobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.chart}>
          <div className={`${styles.axis} numeric`} aria-hidden>
            {[top, top / 2, 0].map((n) => (
              <span key={n}>₦{short.format(toNaira(n))}</span>
            ))}
          </div>
          <div
            className={styles.plot}
            role="group"
            tabIndex={0}
            aria-label="Sales each day. Use the left and right arrow keys to read a day."
            onKeyDown={onKeyDown}
            onPointerLeave={() => setAt(null)}
            onBlur={() => setAt(null)}
          >
            {days.map((d, i) => (
              <div key={d.day} className={styles.day} data-active={i === at} onPointerEnter={() => setAt(i)}>
                <div style={{ height: `${(d.kobo / top) * 100}%` }}>
                  {d.kobo > 0 && <i data-part="ready" style={{ flexGrow: 1 }} />}
                </div>
              </div>
            ))}
            {day && at !== null && (
              <div className={styles.tip} style={{ ['--at' as string]: (at + 0.5) / days.length }} aria-hidden>
                <p>{formatDay(day.day)}</p>
                <p>
                  <strong className="numeric">{formatKobo(day.kobo)}</strong>
                </p>
                <p>{countOf(day.orders)}</p>
              </div>
            )}
          </div>
          <div className={styles.dates} aria-hidden>
            {[...new Set([0, middle, days.length - 1])].map((i) => days[i] && <span key={i}>{formatDay(days[i].day)}</span>)}
          </div>
          <p className="sr-only" role="status">
            {day && `${formatDay(day.day)}: ${formatKobo(day.kobo)}, ${countOf(day.orders)}.`}
          </p>
        </div>
      )}
    </figure>
  );
}
