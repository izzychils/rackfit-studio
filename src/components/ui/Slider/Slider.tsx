import styles from './Slider.module.css';

interface SliderProps {
  id?: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  /** What a screen reader says in place of the bare number. */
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
