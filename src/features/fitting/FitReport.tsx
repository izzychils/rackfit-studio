import { useEffect, useRef } from 'react';
import type { AvatarProfile } from '@/domain/avatar/profile';
import type { Product, SizeSpec } from '@/domain/catalog/schema';
import type { FitResult, recommendSize } from '@/domain/fit/engine';
import { FIT_POINT_INFO, formatCm, formatDelta, type FitPoint } from '@/domain/measurements';
import { useStudio } from '@/features/studio/store';
import { EaseGauge } from './EaseGauge';
import styles from './FitReport.module.css';

interface FitReportProps {
  product: Product;
  size: SizeSpec;
  other: SizeSpec | null;
  results: FitResult[];
  why: string | null;
  profile: AvatarProfile;
  suggestion: ReturnType<typeof recommendSize> | null;
  active: FitPoint | null;
  onPick: (point: FitPoint | null) => void;
}

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export function FitReport({ product, size, other, results, why, profile, suggestion, active, onPick }: FitReportProps) {
  const { selectSize, selectCompareSize } = useStudio.getState();
  const [a, b] = results;
  if (!a) return null;
  const everyPoint = a.points;
  const allMeasured = suggestion !== null && (suggestion.size !== null || suggestion.missing.length === 0);

  return (
    <>
      <div className={styles.pickers}>
        <SizeSelect side="a" label="First size" product={product} value={size.id} onChange={(id) => id && selectSize(id)} />
        <span>with</span>
        <SizeSelect
          side="b"
          label="Second size"
          product={product}
          value={other?.id ?? ''}
          optional
          onChange={(id) => selectCompareSize(id || null)}
        />
      </div>

      <div className={styles.verdicts} role="status">
        {results.map((r, i) => (
          <div key={i} data-side={i === 0 ? 'a' : 'b'}>
            <p className={styles.size}>{r.sizeLabel}</p>
            <p>{r.headline}</p>
          </div>
        ))}
      </div>
      {why && <p className={styles.why}>{why}</p>}

      <Suggestion suggestion={suggestion} />

      <ol className={styles.points}>
        {everyPoint.map((p, i) => {
          const q = b?.points[i];
          return (
            <PointRow key={p.point} active={active === p.point}>
              <button
                type="button"
                className={styles.row}
                aria-expanded={active === p.point}
                onClick={() => onPick(active === p.point ? null : p.point)}
              >
                <span className={`${styles.number} numeric`}>{i + 1}</span>
                <span className={styles.pointName}>{FIT_POINT_INFO[p.point].label}</span>
                <span className={`${styles.ease} numeric`}>
                  <span data-side="a">{p.easeCm === undefined ? 'No data' : formatDelta(p.easeCm)}</span>
                  {q && <span data-side="b">{q.easeCm === undefined ? 'No data' : formatDelta(q.easeCm)}</span>}
                </span>
                <EaseGauge a={p} b={q ?? null} />
              </button>
              {active === p.point && (
                <div className={styles.reason}>
                  <p>
                    <strong>{a.sizeLabel}.</strong> {p.reason}
                  </p>
                  {q && b && (
                    <p>
                      <strong>{b.sizeLabel}.</strong> {q.reason}
                    </p>
                  )}
                  <p className={styles.measure}>
                    {p.bodyCm !== undefined && `Body ${formatCm(p.bodyCm)}. `}
                    {p.garmentCm !== undefined && `${a.sizeLabel} ${formatCm(p.garmentCm)}. `}
                    {b && q?.garmentCm !== undefined && `${b.sizeLabel} ${formatCm(q.garmentCm)}. `}
                    {FIT_POINT_INFO[p.point].where}.
                  </p>
                </div>
              )}
            </PointRow>
          );
        })}
      </ol>

      <p className={styles.basis}>
        {allMeasured
          ? 'Compared with the measurements you entered.'
          : profile.measured.length > 0
            ? 'Compared with your measurements where you entered them, and the avatar’s for the rest.'
            : 'Compared with this avatar’s body, not yours.'}{' '}
        Room is the garment’s measurement minus the body’s. The green band is what this cut is designed for. Garment numbers are
        sample specifications.
      </p>
    </>
  );
}

function Suggestion({ suggestion }: { suggestion: FitReportProps['suggestion'] }) {
  if (!suggestion) return null;
  if (suggestion.size) {
    return (
      <p className={styles.suggestion}>
        By the measurements you entered, <strong>{suggestion.size.label}</strong> sits the way this cut is meant to.
      </p>
    );
  }
  if (suggestion.missing.length === 0)
    return (
      <p className={styles.suggestion}>
        No size in this piece matches your measurements on every point. Compare the two nearest above.
      </p>
    );
  return (
    <p className={styles.hint}>
      For a size suggestion, add your {list(suggestion.missing.map((m) => FIT_POINT_INFO[m].label.toLowerCase()))} below.
    </p>
  );
}

function PointRow({ active, children }: { active: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active]);
  return (
    <li ref={ref} data-active={active}>
      {children}
    </li>
  );
}

interface SizeSelectProps {
  side: 'a' | 'b';
  label: string;
  product: Product;
  value: string;
  optional?: boolean;
  onChange: (id: string) => void;
}

function SizeSelect({ side, label, product, value, optional = false, onChange }: SizeSelectProps) {
  return (
    <label className={styles.select} data-side={side}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        {optional && <option value="">Nothing</option>}
        {product.sizes.map((s) => (
          <option key={s.id} value={s.id} disabled={!s.available}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
