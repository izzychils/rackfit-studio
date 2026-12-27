import { useState } from 'react';
import { formatPrice } from '@/domain/catalog/price';
import { products, type AdminProduct } from '../api';
import { readAmount } from '../parts/money';
import { useAction } from '../use-resource';
import styles from './PriceBox.module.css';
import { isPriced } from './product-fields';

/** A price that can be changed in the list. It saves on Enter, or on leaving the box. */
export function PriceBox({ product: { id, name, price }, onChange }: { product: AdminProduct; onChange: () => void }) {
  const priced = isPriced(price);
  const start = priced ? price.amount.toLocaleString('en-US') : '';
  const [text, setText] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const save = () => {
    if (text.trim() === start) return setProblem(null);
    const amount = readAmount(text);
    if (amount === null) return setProblem('Use a number, like 45000.');
    setProblem(null);
    if (priced && amount === price.amount) return;
    void run(() => products.update(id, { price: { amount, currency: 'NGN', placeholder: false } })).then(
      (ok) => ok && onChange(),
    );
  };

  const alert = problem ?? error?.message;
  return (
    <div className={styles.price}>
      <label data-invalid={alert !== undefined}>
        <span aria-hidden>₦</span>
        <input
          aria-label={`Price of ${name} in naira`}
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
      {alert ? <p role="alert">{alert}</p> : !priced && <p>Shows {formatPrice(price)} as a sample</p>}
    </div>
  );
}
