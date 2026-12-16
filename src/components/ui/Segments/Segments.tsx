import type { ReactNode } from 'react';
import styles from './Segments.module.css';

interface SegmentsProps<T extends string> {
  name: string;
  legend: string;
  options: readonly { value: T; label: ReactNode; disabled?: boolean; title?: string }[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}

/** Radio buttons underneath, so arrow keys and screen readers work as usual. */
export function Segments<T extends string>({ name, legend, options, value, onChange, className }: SegmentsProps<T>) {
  return (
    <fieldset className={className}>
      <legend className="sr-only">{legend}</legend>
      <div className={styles.segments}>
        {options.map((o) => (
          <label key={o.value} className={styles.segment} title={o.title}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={o.value === value}
              disabled={o.disabled ?? false}
              onChange={() => onChange(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
