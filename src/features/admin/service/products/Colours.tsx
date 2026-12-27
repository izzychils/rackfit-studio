import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import { colourways, type AdminProduct } from '../api';
import { Failed } from '../../parts/Notice';
import { useAction } from '../../use-resource';
import { ColourRow } from './ColourRow';
import { toSlug } from './product-draft';
import styles from './products.module.css';

export function Colours({ product, onChange }: { product: AdminProduct; onChange: () => void }) {
  return (
    <section className={styles.panel} aria-labelledby="colours-title">
      <h2 id="colours-title">Colours and pictures</h2>
      <p>
        Photo try-on needs a picture of the garment alone, seen from the front, on a plain or see-through background. At least 768
        pixels tall works best.
      </p>
      {product.colourways.length > 0 && (
        <ul className={styles.colours}>
          {product.colourways.map((c) => (
            <ColourRow key={c.id} productId={product.id} colour={c} onChange={onChange} />
          ))}
        </ul>
      )}
      <AddColour product={product} onAdded={onChange} />
    </section>
  );
}

function AddColour({ product, onAdded }: { product: AdminProduct; onAdded: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [label, setLabel] = useState('');
  const [hex, setHex] = useState('#a993d6');
  const id = toSlug(label);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!id) return;
    const last = Math.max(-1, ...product.colourways.map((c) => c.sort_order));
    void run(() =>
      colourways.add(product.id, { id, label: label.trim(), hex_code: hex.toUpperCase(), available: true, sort_order: last + 1 }),
    ).then((added) => {
      if (!added) return;
      setLabel('');
      onAdded();
    });
  };

  return (
    <form className={styles.add} onSubmit={submit}>
      <TextField
        label="Add a colour"
        placeholder="Midnight"
        maxLength={64}
        autoComplete="off"
        value={label}
        error={fieldError('label') ?? fieldError('id')}
        onChange={(e) => setLabel(e.currentTarget.value)}
      />
      <label className={styles.hex}>
        <span className="sr-only">Swatch for the new colour</span>
        <input type="color" value={hex} onChange={(e) => setHex(e.currentTarget.value)} />
      </label>
      <Button type="submit" tone="secondary" icon="plus" disabled={busy || !id}>
        Add
      </Button>
      {error && error.fields.length === 0 && <Failed error={error} />}
    </form>
  );
}
