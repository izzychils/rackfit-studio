import type { SizeGlance } from '@/domain/fit/glance';
import styles from './SizePicker.module.css';
import { SHORT } from './words';

interface SizePickerProps {
  sizes: readonly SizeGlance[];
  value: string;
  onChange: (sizeId: string) => void;
}

/** One button per size, each with its answer already on it. */
export function SizePicker({ sizes, value, onChange }: SizePickerProps) {
  return (
    <fieldset className={styles.picker}>
      <legend>Tap a size to try it on</legend>
      <div>
        {sizes.map((s) => (
          <label key={s.sizeId} data-glance={s.glance}>
            <input
              type="radio"
              name="finder-size"
              value={s.sizeId}
              checked={s.sizeId === value}
              onChange={() => onChange(s.sizeId)}
            />
            <span>
              <b>{s.label}</b>
              <small>{SHORT[s.glance]}</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
