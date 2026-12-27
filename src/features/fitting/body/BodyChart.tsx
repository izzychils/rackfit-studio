import { BODY_POINTS, type AvatarProfile, type BodyPoint } from '@/domain/avatar/profile';
import type { FitResult } from '@/domain/fit/engine';
import { FIT_POINT_INFO, type FitPoint, type Unit } from '@/domain/measurements';
import styles from './BodyChart.module.css';
import { BodyRow } from './BodyRow';
import { FitNote } from './FitNote';

interface BodyChartProps {
  profile: AvatarProfile;
  results: readonly FitResult[];
  unit: Unit;
  active: FitPoint | null;
  onPick: (point: FitPoint | null) => void;
}

/** Every measurement of the body, what the garment measures there, and what that means. */
export function BodyChart({ profile, results, unit, active, onPick }: BodyChartProps) {
  const [a, b] = results;
  const points = a?.points.map((p) => p.point) ?? [];
  const at = (point: BodyPoint | FitPoint) => {
    const i = points.indexOf(point as FitPoint);
    return i < 0 ? null : { number: i + 1, a: a!.points[i]!, b: b?.points[i] ?? null };
  };
  /** Compared, but not something people are asked for. */
  const extra = points.filter((p) => !(BODY_POINTS as readonly string[]).includes(p));
  return (
    <div className={styles.chart}>
      <h3>Measurements</h3>
      <p className={styles.intro}>
        These move with the slider. Drag one to change it, or type your own.
        {a && ` The line under each says how ${a.sizeLabel} sits there.`}
      </p>
      <ul>
        {BODY_POINTS.map((point) => {
          const fit = at(point);
          return (
            <BodyRow
              key={`${profile.presetId}-${point}`}
              point={point}
              profile={profile}
              unit={unit}
              number={fit?.number ?? null}
            >
              {fit && <FitNote {...fit} {...{ results, unit, active, onPick }} />}
            </BodyRow>
          );
        })}
        {extra.map((point) => {
          const fit = at(point)!;
          return (
            <li key={point} className={styles.row}>
              <p className={styles.label}>
                <span className={`${styles.number} numeric`}>{fit.number}</span>
                {FIT_POINT_INFO[point].label}
                <small>worked out from the hip</small>
              </p>
              <FitNote {...fit} {...{ results, unit, active, onPick }} />
            </li>
          );
        })}
      </ul>
      {a && (
        <p className={styles.intro}>
          Spare room is what is left between you and the cloth. Garment numbers here are sample sizes, not measured stock.
        </p>
      )}
    </div>
  );
}
