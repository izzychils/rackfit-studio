import type { Product } from '@/domain/catalog/schema';
import type { FitResult } from '@/domain/fit/engine';
import { VERDICT_LABEL } from '@/domain/fit/words';
import styles from './SizeChips.module.css';

interface SizeChipsProps {
  product: Product;
  value: string;
  /** How each size sits on the body being shown. */
  results: ReadonlyMap<string, FitResult>;
  suggested: string | null;
  soldOut: (sizeId: string) => boolean;
  onChange: (sizeId: string) => void;
}

/** Every size with its answer already on it, for the body as it is right now. */
export function SizeChips({ product, value, results, suggested, soldOut, onChange }: SizeChipsProps) {
  return (
    <fieldset className={styles.sizes}>
      <legend>Size</legend>
      <div>
        {product.sizes.map((s) => {
          const overall = results.get(s.id)?.overall ?? 'unknown';
          const gone = !s.available || soldOut(s.id);
          return (
            <label key={s.id} data-verdict={overall}>
              <input
                type="radio"
                name="fit-size"
                value={s.id}
                checked={s.id === value}
                disabled={!s.available}
                onChange={() => onChange(s.id)}
              />
              <span>
                <b>{s.label}</b>
                <small>{VERDICT_LABEL[overall]}</small>
                {gone && <small className={styles.gone}>Sold out</small>}
              </span>
              {s.id === suggested && <em>Suggested</em>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
