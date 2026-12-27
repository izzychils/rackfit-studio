import { useState } from 'react';
import { Button, ButtonLink, Dialog } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { formatPrice, totalPrice } from '@/domain/catalog/price';
import { variantKey } from '@/domain/shop/cart';
import styles from './OutfitBar.module.css';
import { isForSale, wanted } from './stock';
import { useAdd, useCartStore } from './store';

const named = ({ product, size }: Selection) => (product.sizes.length > 1 ? `${product.name} in ${size.label}` : product.name);

/** The outfit as one thing to buy. Pressing twice never puts a piece in twice. */
export function OutfitBar({ pieces: outfit, plain = false }: { pieces: readonly Selection[]; plain?: boolean }) {
  const { busy, failure, landed } = useCartStore();
  const add = useAdd();
  const [asking, setAsking] = useState(false);
  const [added, setAdded] = useState<{ pieces: string; note: string } | null>(null);
  const ready = outfit.filter(isForSale);
  const missing = outfit.filter((s) => !isForSale(s));
  // By what is in it. The list itself is made again every time the room is drawn.
  const keys = ready.map((s) => variantKey(wanted(s)));
  const pieces = keys.join(' ');
  const total = totalPrice(ready.map((s) => s.product.price));
  const price = total ? formatPrice(total) : '';
  const arrived = keys.length > 0 && keys.every((k) => landed.includes(k));
  const note = added?.pieces === pieces ? added.note : arrived ? 'Everything is in your cart.' : null;
  const done = note !== null;
  if (outfit.length === 0) return null;

  const buy = async () => {
    setAsking(false);
    const refused = await add(ready.map(wanted), 'ensure');
    // Without an answer the store keeps the message, and it is shown below.
    if (!refused) return;
    const left = refused.map((r) => `${r.name} was left out. ${r.reason}`).join(' ');
    setAdded({ pieces, note: left || 'Everything is in your cart.' });
  };

  return (
    <div className={styles.bar} data-plain={plain}>
      <div className={styles.total}>
        <p>
          {ready.length} {ready.length === 1 ? 'piece' : 'pieces'}
          {missing.length > 0 && `, ${missing.length} sold out`}
        </p>
        <b className="numeric">{price}</b>
      </div>
      {done ? (
        <ButtonLink href="/cart" tone="accent" icon="check">
          See your cart
        </ButtonLink>
      ) : (
        <Button
          icon="cart"
          disabled={busy !== null || ready.length === 0}
          onClick={() => (missing.length > 0 ? setAsking(true) : void buy())}
        >
          {busy === 'all' ? 'Adding…' : 'Add outfit to cart'}
        </Button>
      )}
      <p role="status" className={failure && !done ? styles.failure : styles.note}>
        {note ?? failure}
      </p>
      {asking && (
        <Dialog
          title="Add the rest?"
          onClose={() => setAsking(false)}
          actions={
            <>
              <Button onClick={() => void buy()}>
                Add {ready.length} {ready.length === 1 ? 'piece' : 'pieces'}
              </Button>
              <Button tone="secondary" onClick={() => setAsking(false)}>
                Go back
              </Button>
            </>
          }
        >
          <p>
            {missing.map(named).join(' and ')} {missing.length > 1 ? 'are' : 'is'} sold out. The other {ready.length} can go in
            your cart{price && ` for ${price}`}.
          </p>
        </Dialog>
      )}
    </div>
  );
}
