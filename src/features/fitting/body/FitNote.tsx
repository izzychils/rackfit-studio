import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui';
import type { FitResult, PointResult } from '@/domain/fit/engine';
import { explainPoint, roomLabel } from '@/domain/fit/words';
import { FIT_POINT_INFO, formatLength, type FitPoint, type Unit } from '@/domain/measurements';
import { EaseGauge } from '../fit/EaseGauge';
import styles from './BodyChart.module.css';

interface FitNoteProps {
  a: PointResult;
  b: PointResult | null;
  results: readonly FitResult[];
  unit: Unit;
  active: FitPoint | null;
  onPick: (point: FitPoint | null) => void;
}

/** How the garment sits at one point. Pressing it explains. */
export function FitNote({ a, b, results, unit, active, onPick }: FitNoteProps) {
  const open = active === a.point;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open]);
  const sides = [a, ...(b ? [b] : [])];
  return (
    <div ref={ref} className={styles.fit}>
      <button type="button" aria-expanded={open} onClick={() => onPick(open ? null : a.point)}>
        {sides.map((p, i) => (
          <span key={i} data-verdict={p.verdict}>
            {results[i]!.sizeLabel}: {roomLabel(p, unit)}
          </span>
        ))}
        <span className={styles.more}>
          Why
          <Icon name="down" size={14} />
        </span>
      </button>
      {open && (
        <div className={styles.why}>
          <EaseGauge a={a} b={b} />
          {sides.map((p, i) => (
            <p key={i}>
              <b>{results[i]!.sizeLabel}</b>
              {p.garmentCm !== undefined && ` measures ${formatLength(p.garmentCm, unit)} here`}. {explainPoint(p, unit)}
            </p>
          ))}
          <p>Where to measure: {FIT_POINT_INFO[a.point].where.toLowerCase()}.</p>
        </div>
      )}
    </div>
  );
}
