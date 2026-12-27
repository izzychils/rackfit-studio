import { useId, type ReactNode } from 'react';
import { Icon } from '../Icon';
import styles from './Select.module.css';

interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  /** Leaves the label to screen readers, for a list where a heading already says it. */
  quiet?: boolean;
}

/** The browser's own list, so it works with every keyboard and phone. */
export function Select<T extends string>({ label, value, options, onChange, quiet = false }: SelectProps<T>) {
  const id = useId();
  return (
    <div className={styles.select}>
      <label htmlFor={id} className={quiet ? 'sr-only' : undefined}>
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.currentTarget.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="down" size={16} />
    </div>
  );
}
