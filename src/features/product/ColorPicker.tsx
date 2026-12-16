import type { Selection } from '@/domain/catalog/catalog';
import { useStudio } from '@/features/studio/store';
import styles from './ColorPicker.module.css';

export function ColorPicker({ selection: { product, colorway } }: { selection: Selection }) {
  const selectColor = useStudio((s) => s.selectColor);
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
              checked={c.id === colorway.id}
              disabled={!c.available}
              onChange={() => selectColor(c.id)}
            />
            <span className={styles.dot} style={{ background: c.hex }} />
            <span className="sr-only">{c.label}</span>
          </label>
        ))}
        <p className={styles.label} aria-hidden>
          {colorway.label}
        </p>
      </div>
    </fieldset>
  );
}
