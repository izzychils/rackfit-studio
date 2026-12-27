import { useId, useState, type ReactNode } from 'react';
import { Slider } from '@/components/ui';
import { bodyRange, bodyValue, type AvatarProfile, type BodyPoint } from '@/domain/avatar/profile';
import { CM_PER_INCH, FIT_POINT_INFO, formatLength, inUnit, type Unit } from '@/domain/measurements';
import { useStudio } from '@/features/studio/store';
import styles from './BodyChart.module.css';

export const BODY_LABEL: Record<BodyPoint, string> = {
  height: 'Height',
  chest: 'Chest or bust',
  waist: 'Waist',
  hip: 'Hips',
  shoulder: 'Shoulders',
  inseam: 'Inside leg',
};

const WHERE: Record<BodyPoint, string> = {
  height: 'Standing straight, without shoes',
  chest: FIT_POINT_INFO.chest.where,
  waist: FIT_POINT_INFO.waist.where,
  hip: FIT_POINT_INFO.hip.where,
  shoulder: FIT_POINT_INFO.shoulder.where,
  inseam: FIT_POINT_INFO.inseam.where,
};

/** Wider than the mannequin can show. A real measurement is always accepted. */
const ACCEPTED: Record<BodyPoint, readonly [number, number]> = {
  height: [130, 220],
  chest: [60, 180],
  waist: [50, 180],
  hip: [60, 190],
  shoulder: [28, 65],
  inseam: [55, 105],
};

interface BodyRowProps {
  point: BodyPoint;
  profile: AvatarProfile;
  unit: Unit;
  /** The number of its marker on the mannequin. */
  number: number | null;
  children: ReactNode;
}

export function BodyRow({ point, profile, unit, number, children }: BodyRowProps) {
  const setBody = useStudio((s) => s.setBody);
  const id = useId();
  const cm = bodyValue(profile, point);
  const [draft, setDraft] = useState<string | null>(null);
  const [min, max] = bodyRange(profile.presetId, point);
  const [low, high] = ACCEPTED[point];
  const toCm = (text: string) => Number(text) * (unit === 'cm' ? 1 : CM_PER_INCH);
  const accepts = (value: number) => value >= low && value <= high;
  const invalid = draft !== null && draft !== '' && !accepts(toCm(draft));

  const type = (text: string) => {
    const clean = text.replace(',', '.').replace(/[^\d.]/g, '');
    setDraft(clean);
    const value = toCm(clean);
    if (clean !== '' && accepts(value)) setBody(point, Math.round(value * 10) / 10, 'measured');
  };

  return (
    <li className={styles.row}>
      <label htmlFor={id} className={styles.label}>
        {number !== null && <span className={`${styles.number} numeric`}>{number}</span>}
        {BODY_LABEL[point]}
        {profile.measured.includes(point) && <small className={styles.yours}>yours</small>}
      </label>
      <span className={styles.field}>
        <input
          id={id}
          className="numeric"
          inputMode="decimal"
          autoComplete="off"
          value={draft ?? String(inUnit(cm, unit))}
          aria-invalid={invalid}
          aria-describedby={`${id}-where`}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setDraft(null)}
          // The number shown may already be right. Enter claims it.
          onKeyDown={(e) => e.key === 'Enter' && type(e.currentTarget.value)}
          onChange={(e) => type(e.currentTarget.value)}
        />
        {unit}
      </span>
      <Slider
        label={`${BODY_LABEL[point]} of the mannequin`}
        min={min}
        max={max}
        value={cm}
        valueText={formatLength(cm, unit)}
        onChange={(v) => {
          setDraft(null);
          setBody(point, v, 'slider');
        }}
      />
      {children}
      <p id={`${id}-where`} className={invalid ? styles.error : 'sr-only'}>
        {invalid ? `Enter ${formatLength(low, unit)} to ${formatLength(high, unit)}.` : WHERE[point]}
      </p>
    </li>
  );
}
