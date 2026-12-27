import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import { colourways, type AdminProduct } from '../api';
import { Failed } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import { useAction } from '../use-resource';
import { ColourRow } from './ColourRow';
import styles from './products.module.css';
import { toSlug, trimOf } from './slug';

interface ColoursProps {
  product: AdminProduct;
  /** This site has renders of it, so only colours we do not know need a shop picture. */
  shaped: boolean;
  onChange: () => void;
}

export function Colours({ product, shaped, onChange }: ColoursProps) {
  return (
    <Panel
      title="Colours and pictures"
      lead="Photo try-on needs a picture of the garment alone, seen from the front, on a plain or see-through background. At least 768 pixels tall works best."
    >
      <ul className={styles.colours}>
        {product.colorways.map((c) => (
          <ColourRow
            key={`${c.id}.${c.hex}.${c.trimHex}`}
            product={product}
            colour={c}
            shaped={shaped}
            only={product.colorways.length === 1}
            onChange={onChange}
          />
        ))}
      </ul>
      <AddColour product={product} onAdded={onChange} />
    </Panel>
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
    void run(() => colourways.add(product.id, { id, label: label.trim(), hex, trimHex: trimOf(hex), available: true })).then(
      (added) => {
        if (!added) return;
        setLabel('');
        onAdded();
      },
    );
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
