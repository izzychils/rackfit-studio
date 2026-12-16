import type { PointResult } from '@/domain/fit/engine';
import styles from './EaseGauge.module.css';

/**
 * Room between body and garment on one line. Zero is the body itself, the band
 * is what the cut intends, and each size is a dot. Decorative: the numbers
 * beside it say the same.
 */
export function EaseGauge({ a, b }: { a: PointResult; b: PointResult | null }) {
  const { band } = a;
  if (!band) return null;
  const values = [a.easeCm, b?.easeCm].filter((v): v is number => v !== undefined);
  const low = Math.min(0, band.min, ...values) - 3;
  const high = Math.max(band.max, ...values) + 3;
  const at = (cm: number) => `${((cm - low) / (high - low)) * 100}%`;
  return (
    <span className={styles.gauge} aria-hidden>
      <span className={styles.band} style={{ left: at(band.min), right: `calc(100% - ${at(band.max)})` }} />
      <span className={styles.zero} style={{ left: at(0) }} />
      {a.easeCm !== undefined && <span className={styles.dot} data-side="a" style={{ left: at(a.easeCm) }} />}
      {b?.easeCm !== undefined && <span className={styles.dot} data-side="b" style={{ left: at(b.easeCm) }} />}
    </span>
  );
}
