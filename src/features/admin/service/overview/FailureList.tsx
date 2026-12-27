import Link from 'next/link';
import { adviceFor } from '../failure-advice';
import styles from './Overview.module.css';

/** Most common first, each with what to do about it. */
export function FailureList({ counts }: { counts: Readonly<Record<string, number>> }) {
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const most = rows[0]?.[1] ?? 1;
  if (rows.length === 0) return <p className={styles.quiet}>Nothing failed in this period.</p>;
  return (
    <>
      <ul className={styles.failures}>
        {rows.map(([code, count]) => {
          const { title, advice } = adviceFor(code);
          return (
            <li key={code}>
              <div>
                <strong>{title}</strong>
                <span>{advice}</span>
              </div>
              <div className={styles.bar}>
                <i style={{ width: `${(count / most) * 100}%` }} aria-hidden />
                <b className="numeric">{count}</b>
              </div>
            </li>
          );
        })}
      </ul>
      <p className={styles.quiet}>
        <Link href="/admin/service/try-ons?status=failed">See which pieces they were</Link>
      </p>
    </>
  );
}
