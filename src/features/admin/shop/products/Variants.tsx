import { useState } from 'react';
import { Badge, Button, Switch } from '@/components/ui';
import type { ProductDetail, VariantRow } from '@/domain/shop/contract';
import { ApiFailure } from '@/lib/api';
import { nairaText, readNaira } from '../../parts/money';
import { Failed } from '../../parts/Notice';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import table from '../../parts/Table.module.css';
import { useAction } from '../../use-resource';
import { variantsApi } from '../api';
import { useMay } from '../session';
import styles from './ProductForm.module.css';
import { StockDialog } from './StockDialog';

const noPrice = () => new ApiFailure(422, 'Write a price in naira, like 12500.');

/** Every colour in every size, each with its own code, price and count. */
export function Variants({ product, onChange }: { product: ProductDetail; onChange: () => void }) {
  const [counting, setCounting] = useState<VariantRow | null>(null);
  const may = useMay('catalog.write');
  return (
    <Panel
      title="Prices and stock"
      lead="One row for every colour in every size. “Set aside” is in somebody’s unfinished payment, so it cannot be sold twice."
    >
      {may && <OnePrice variants={product.variants} onChange={onChange} />}
      <div className={table.wrap}>
        <table className={table.table}>
          <thead>
            <tr>
              <th scope="col">Colour and size</th>
              <th scope="col">SKU</th>
              <th scope="col">Price in naira</th>
              <th scope="col">Stock</th>
              <th scope="col">On sale</th>
              <th scope="col">
                <span className="sr-only">Save</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {product.variants.map((v) => (
              <Row key={`${v.id}-${v.version}`} variant={v} may={may} onChange={onChange} onCount={() => setCounting(v)} />
            ))}
          </tbody>
        </table>
      </div>
      {counting && (
        <StockDialog
          variant={counting}
          onClose={() => setCounting(null)}
          onDone={() => {
            setCounting(null);
            onChange();
          }}
        />
      )}
    </Panel>
  );
}

interface RowProps {
  variant: VariantRow;
  may: boolean;
  onChange: () => void;
  onCount: () => void;
}

function Row({ variant, may, onChange, onCount }: RowProps) {
  const { busy, error, run, fieldError } = useAction();
  const count = useMay('stock.write');
  const [sku, setSku] = useState(variant.sku);
  const [price, setPrice] = useState(nairaText(variant.priceKobo));
  const [active, setActive] = useState(variant.active);
  const { id, version } = variant;
  const name = `${variant.color}, ${variant.size}`;
  const dirty = sku !== variant.sku || price !== nairaText(variant.priceKobo) || active !== variant.active;
  const save = () =>
    void run(async () => {
      const priceKobo = readNaira(price);
      if (priceKobo === null) throw noPrice();
      await variantsApi.update(id, { sku, priceKobo, active, version });
    }).then((ok) => ok && onChange());
  return (
    <tr aria-busy={busy}>
      <th scope="row">
        <span>
          {name}
          {error && (
            <small className={styles.error} role="alert">
              {fieldError('sku') ?? error.message}
            </small>
          )}
        </span>
      </th>
      <td data-label="SKU">
        <input
          className={`${styles.small} ${styles.sku}`}
          aria-label={`SKU of ${name}`}
          value={sku}
          readOnly={!may}
          onChange={(e) => setSku(e.currentTarget.value.toUpperCase())}
        />
      </td>
      <td data-label="Price in naira">
        <input
          className={`${styles.small} ${styles.price}`}
          aria-label={`Price of ${name}`}
          inputMode="decimal"
          value={price}
          readOnly={!may}
          onChange={(e) => setPrice(e.currentTarget.value)}
        />
      </td>
      <td data-label="Stock">
        <span className={styles.stock}>
          <span>
            <b className="numeric">{variant.stock}</b>
            {variant.reserved > 0 && <small>{variant.reserved} set aside</small>}
          </span>
          {variant.stock - variant.reserved <= 0 && <Badge tone="alert">Sold out</Badge>}
          {count && (
            <Button size="small" tone="secondary" onClick={onCount}>
              Change<span className="sr-only"> stock of {name}</span>
            </Button>
          )}
        </span>
      </td>
      <td data-label="On sale">
        {may ? (
          <Switch checked={active} onChange={setActive}>
            <span className="sr-only">{name} is on sale</span>
          </Switch>
        ) : active ? (
          'Yes'
        ) : (
          'No'
        )}
      </td>
      <td data-end>
        {dirty && may && (
          <Button size="small" disabled={busy} onClick={save}>
            Save<span className="sr-only"> {name}</span>
          </Button>
        )}
      </td>
    </tr>
  );
}

/** Most pieces cost the same in every size, so that takes one step and not fifteen. */
function OnePrice({ variants, onChange }: { variants: readonly VariantRow[]; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [price, setPrice] = useState('');
  const save = () =>
    void run(async () => {
      const priceKobo = readNaira(price);
      if (priceKobo === null) throw noPrice();
      // One after the other, so that a refusal stops the rest and the list shows how far it got.
      for (const { id, sku, active, version, priceKobo: before } of variants)
        if (before !== priceKobo) await variantsApi.update(id, { sku, priceKobo, active, version });
      setPrice('');
    }).then(onChange);
  return (
    <>
      <form
        className={panel.row}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input
          className={`${styles.small} ${styles.price}`}
          aria-label="One price for all of them, in naira"
          placeholder="Naira"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.currentTarget.value)}
        />
        <Button type="submit" size="small" tone="secondary" disabled={busy || !price}>
          {busy ? 'Saving…' : 'Use this price for all of them'}
        </Button>
      </form>
      {error && <Failed error={error} />}
    </>
  );
}
