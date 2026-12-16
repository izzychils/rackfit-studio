import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './controls.module.css';
import { Icon, type IconName } from './Icon';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'secondary'; icon?: IconName };

export function Button({ tone = 'primary', icon, className = '', children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${styles.button} ${styles[tone]} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={19} />}
      {children}
    </button>
  );
}

type RoundProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  icon: IconName;
  label: string;
  filled?: boolean;
};

/** An icon-only button. The label is required, because nothing else names it. */
export function RoundButton({ icon, label, filled, className = '', type = 'button', ...rest }: RoundProps) {
  return (
    <button type={type} aria-label={label} title={label} className={`${styles.round} ${className}`} {...rest}>
      <Icon name={icon} filled={filled ?? false} />
    </button>
  );
}

interface SegmentsProps<T extends string> {
  name: string;
  legend: string;
  options: readonly { value: T; label: ReactNode; disabled?: boolean; title?: string }[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}

/** Radio buttons underneath, so arrow keys and screen readers work as usual. */
export function Segments<T extends string>({ name, legend, options, value, onChange, className = '' }: SegmentsProps<T>) {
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

interface SliderProps {
  id?: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  valueText: string;
  onChange: (value: number) => void;
}

export function Slider({ id, label, min, max, step = 1, value, valueText, onChange }: SliderProps) {
  const shown = Math.min(max, Math.max(min, value));
  return (
    <input
      id={id}
      type="range"
      className={styles.slider}
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={shown}
      style={{ ['--fill' as string]: `${((shown - min) / (max - min)) * 100}%` }}
      onChange={(e) => onChange(Number(e.currentTarget.value))}
    />
  );
}
