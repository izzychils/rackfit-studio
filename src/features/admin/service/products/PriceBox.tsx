import { useState } from 'react';
import { products, type AdminProduct } from '../api';
import { useAction } from '../../use-resource';
import { readFields, toFields } from './product-draft';
import styles from './PriceBox.module.css';

const symbolOf = (currency: string): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find((p) => p.type === 'currency')?.value ?? currency;

/** A price that can be changed in the list. It saves on Enter, or on leaving the box. */
export function PriceBox({ product, onChange }: { product: AdminProduct; onChange: () => void }) {
  const start = product.price === null ? '' : product.price.toLocaleString('en-US');
  const [text, setText] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const save = () => {
    if (text.trim() === start) return setProblem(null);
    const read = readFields({ ...toFields(product), price: text });
    if ('errors' in read) return setProblem(read.errors.price ?? 'Open the product to fix it.');
    setProblem(null);
    if (read.draft.price === product.price) return;
    void run(() => products.update(product.id, { price: read.draft.price })).then((ok) => ok && onChange());
  };

  const note = problem ?? error?.message;
  return (
    <div className={styles.price}>
      <label data-invalid={note !== undefined}>
        <span aria-hidden>{symbolOf(product.currency)}</span>
        <input
          aria-label={`Price of ${product.name} in ${product.currency}`}
          inputMode="decimal"
          autoComplete="off"
          placeholder="Set a price"
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.currentTarget.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') setText(start);
          }}
        />
      </label>
      {note && <p role="alert">{note}</p>}
    </div>
  );
}
