import type { Product } from '@/domain/catalog/schema';
import styles from './ColorPicker.module.css';

interface ColorPickerProps {
  product: Product;
  value: string;
  onChange: (colorId: string) => void;
}

export function ColorPicker({ product, value, onChange }: ColorPickerProps) {
  const current = product.colorways.find((c) => c.id === value);
  return (
    <fieldset className={styles.picker}>
      <legend className="sr-only">Colour</legend>
      <div className={styles.row}>
        {product.colorways.map((c) => (
          <label key={c.id} className={styles.swatch} title={c.available ? c.label : `${c.label}, unavailable`}>
            <input
              type="radio"
              name="colour"
              value={c.id}
              checked={c.id === value}
              disabled={!c.available}
              onChange={() => onChange(c.id)}
            />
            <span className={styles.dot} style={{ background: c.hex }} />
            <span className="sr-only">{c.label}</span>
          </label>
        ))}
        <p className={styles.label} aria-hidden>
          {current?.label}
        </p>
      </div>
    </fieldset>
  );
}
